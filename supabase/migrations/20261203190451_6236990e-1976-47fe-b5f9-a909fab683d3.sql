CREATE TABLE public.security_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_user_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.security_audit_log TO authenticated;
GRANT ALL ON public.security_audit_log TO service_role;
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_verified_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL
     AND _user_id = auth.uid()
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin'::app_role)
     AND coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'aal', '') = 'aal2'
$$;
REVOKE EXECUTE ON FUNCTION public.is_verified_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_verified_admin(uuid) TO authenticated, service_role;

CREATE POLICY "Verified admins can read security audit log"
  ON public.security_audit_log FOR SELECT TO authenticated
  USING (public.is_verified_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE(id uuid, name text, email text, roles text[], created_at timestamptz, has_verified_mfa boolean)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_verified_admin(auth.uid()) THEN RAISE EXCEPTION 'not authorized'; END IF;
  INSERT INTO public.security_audit_log(actor_id, action) VALUES (auth.uid(), 'admin_list_users');
  RETURN QUERY
  SELECT p.id, p.name, p.email,
         coalesce((SELECT array_agg(r.role::text ORDER BY r.role::text) FROM public.user_roles r WHERE r.user_id = p.id), ARRAY[]::text[]),
         p.created_at,
         EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = p.id AND f.status = 'verified')
  FROM public.profiles p
  ORDER BY p.created_at DESC;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id uuid, p_role text, p_grant boolean)
RETURNS json LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_role app_role;
BEGIN
  IF NOT public.is_verified_admin(auth.uid()) THEN RAISE EXCEPTION 'not authorized'; END IF;
  IF p_role NOT IN ('provider','admin') THEN RAISE EXCEPTION 'invalid role'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN RAISE EXCEPTION 'user not found'; END IF;
  v_role := p_role::app_role;
  IF p_grant THEN
    INSERT INTO public.user_roles(user_id, role)
    SELECT p_user_id, v_role
    WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id AND role = v_role);
  ELSE
    IF v_role = 'admin' AND p_user_id = auth.uid() THEN RAISE EXCEPTION 'cannot remove your own admin role'; END IF;
    IF v_role = 'admin' AND (SELECT count(*) FROM public.user_roles WHERE role = 'admin') <= 1 THEN
      RAISE EXCEPTION 'cannot remove the last admin';
    END IF;
    DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = v_role;
  END IF;
  INSERT INTO public.security_audit_log(actor_id, action, target_user_id, metadata)
  VALUES (auth.uid(), CASE WHEN p_grant THEN 'role_granted' ELSE 'role_revoked' END, p_user_id, jsonb_build_object('role', p_role));
  RETURN json_build_object('success', true);
END $$;

CREATE OR REPLACE FUNCTION public.admin_list_invitations()
RETURNS TABLE(id uuid, provider_id uuid, provider_name text, patient_name text, patient_email text, status text, expires_at timestamptz, used_at timestamptz, created_at timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_verified_admin(auth.uid()) THEN RAISE EXCEPTION 'not authorized'; END IF;
  INSERT INTO public.security_audit_log(actor_id, action) VALUES (auth.uid(), 'admin_list_invitations');
  RETURN QUERY
  SELECT i.id, i.provider_id, p.name, i.patient_name, i.patient_email, i.status, i.expires_at, i.used_at, i.created_at
  FROM public.patient_invitations i LEFT JOIN public.profiles p ON p.id = i.provider_id
  ORDER BY i.created_at DESC LIMIT 500;
END $$;

CREATE OR REPLACE FUNCTION public.admin_list_relationships()
RETURNS TABLE(id uuid, patient_id uuid, patient_name text, provider_id uuid, provider_name text, status text, created_at timestamptz, updated_at timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_verified_admin(auth.uid()) THEN RAISE EXCEPTION 'not authorized'; END IF;
  INSERT INTO public.security_audit_log(actor_id, action) VALUES (auth.uid(), 'admin_list_relationships');
  RETURN QUERY
  SELECT r.id, r.patient_id, pa.name, r.provider_id, pr.name, r.status, r.created_at, r.updated_at
  FROM public.patient_provider_relationships r
  LEFT JOIN public.profiles pa ON pa.id = r.patient_id
  LEFT JOIN public.profiles pr ON pr.id = r.provider_id
  ORDER BY r.created_at DESC LIMIT 500;
END $$;

CREATE OR REPLACE FUNCTION public.admin_security_status()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_verified_admin(auth.uid()) THEN RAISE EXCEPTION 'not authorized'; END IF;
  RETURN json_build_object(
    'admins', (SELECT count(*) FROM public.user_roles WHERE role = 'admin'),
    'providers', (SELECT count(*) FROM public.user_roles WHERE role = 'provider'),
    'providers_without_mfa', (SELECT count(*) FROM public.user_roles r WHERE r.role = 'provider'
        AND NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = r.user_id AND f.status = 'verified')),
    'admins_without_mfa', (SELECT count(*) FROM public.user_roles r WHERE r.role = 'admin'
        AND NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = r.user_id AND f.status = 'verified')),
    'patients', (SELECT count(*) FROM public.user_roles WHERE role = 'patient'),
    'pending_invitations', (SELECT count(*) FROM public.patient_invitations WHERE status = 'pending' AND expires_at > now()),
    'active_relationships', (SELECT count(*) FROM public.patient_provider_relationships WHERE status = 'active')
  );
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['admin_list_users()','admin_set_role(uuid,text,boolean)','admin_list_invitations()','admin_list_relationships()','admin_security_status()'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM public, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
END $$;