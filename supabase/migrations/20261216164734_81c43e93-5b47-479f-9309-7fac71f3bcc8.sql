CREATE OR REPLACE FUNCTION public.sync_journal_shared_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.shared_with_provider = true
     AND (TG_OP = 'INSERT' OR OLD.shared_with_provider IS DISTINCT FROM true) THEN
    NEW.shared_at := now();
  ELSIF TG_OP = 'UPDATE'
        AND OLD.shared_with_provider = true
        AND NEW.shared_with_provider = false THEN
    NEW.shared_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;