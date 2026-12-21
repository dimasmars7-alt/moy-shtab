-- Fix cloud saves for existing planner rows.
-- The old INSERT ... SELECT ... WHERE expected_revision = 0 emitted no row for
-- revisions above zero, so its ON CONFLICT UPDATE branch could never run.
CREATE OR REPLACE FUNCTION public.life_save_state(expected_revision bigint, state_payload jsonb)
RETURNS TABLE(revision bigint, updated_at timestamp with time zone)
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING errcode = 'P0001';
  END IF;

  IF expected_revision IS NULL
     OR expected_revision < 0
     OR state_payload IS NULL
     OR jsonb_typeof(state_payload) <> 'object'
     OR octet_length(state_payload::text) > 1000000 THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD' USING errcode = '22023';
  END IF;

  IF expected_revision = 0 THEN
    RETURN QUERY
    INSERT INTO public.life_states AS s (user_id, payload, revision, updated_at)
    VALUES (uid, state_payload, 1, now())
    ON CONFLICT (user_id) DO NOTHING
    RETURNING s.revision, s.updated_at;
  ELSE
    RETURN QUERY
    UPDATE public.life_states AS s
       SET payload = state_payload,
           revision = s.revision + 1,
           updated_at = now()
     WHERE s.user_id = uid
       AND s.revision = expected_revision
    RETURNING s.revision, s.updated_at;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REVISION_CONFLICT' USING errcode = 'P0001';
  END IF;
END;
$function$;
