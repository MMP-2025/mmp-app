REVOKE SELECT ON public.security_audit_log FROM authenticated;
CREATE OR REPLACE FUNCTION public.admin_list_security_audit(p_limit integer DEFAULT 200)
RETURNS TABLE(id uuid, actor_id uuid, actor_name text, action text, target_user_id uuid, target_name text, metadata jsonb, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_verified_admin(auth.uid()) THEN RAISE EXCEPTION 'not authorized'; END IF;
  RETURN QUERY
  SELECT l.id, l.actor_id, a.name, l.action, l.target_user_id, t.name, l.metadata, l.created_at
  FROM public.security_audit_log l
  LEFT JOIN public.profiles a ON a.id = l.actor_id
  LEFT JOIN public.profiles t ON t.id = l.target_user_id
  ORDER BY l.created_at DESC
  LIMIT LEAST(GREATEST(coalesce(p_limit, 200), 1), 500);
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_list_security_audit(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_security_audit(integer) TO authenticated, service_role;