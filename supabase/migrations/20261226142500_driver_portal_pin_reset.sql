CREATE TABLE IF NOT EXISTS private.driver_portal_pin_reset_attempts (
  identifier_key text PRIMARY KEY,
  failed_attempts smallint NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

REVOKE ALL ON TABLE private.driver_portal_pin_reset_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reset_driver_portal_pin(
  p_identifier text,
  p_identity text,
  p_new_pin text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, extensions, pg_temp
AS $$
DECLARE
  v_identifier text;
  v_identifier_key text;
  v_identity_card text;
  v_identity_name text;
  v_driver_id public.drivers.id%TYPE;
  v_locked_until timestamptz;
BEGIN
  IF p_new_pin IS NULL OR p_new_pin !~ '^[0-9]{4}$'
    OR NULLIF(btrim(p_identifier), '') IS NULL
    OR NULLIF(btrim(p_identity), '') IS NULL
    OR length(btrim(p_identifier)) > 254
    OR length(btrim(p_identity)) > 120
  THEN
    RAISE EXCEPTION 'Enter a registered contact, identity detail, and four-digit PIN.' USING ERRCODE = '22023';
  END IF;

  IF position('@' IN p_identifier) > 0 THEN
    v_identifier := lower(btrim(p_identifier));
    IF v_identifier !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
      RAISE EXCEPTION 'Enter a valid email address or Ghana phone number.' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_identifier := private.normalize_ghana_phone(p_identifier);
    IF v_identifier IS NULL THEN
      RAISE EXCEPTION 'Enter a valid email address or Ghana phone number.' USING ERRCODE = '22023';
    END IF;
  END IF;

  v_identifier_key := encode(digest(v_identifier, 'sha256'), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(v_identifier_key, 0));

  SELECT attempts.locked_until
  INTO v_locked_until
  FROM private.driver_portal_pin_reset_attempts AS attempts
  WHERE attempts.identifier_key = v_identifier_key;

  IF v_locked_until > clock_timestamp() THEN
    RETURN false;
  END IF;

  v_identity_card := private.normalize_ghana_card(p_identity);
  v_identity_name := lower(regexp_replace(btrim(p_identity), '[[:space:]]+', ' ', 'g'));

  SELECT driver.id
  INTO v_driver_id
  FROM public.drivers AS driver
  WHERE (
      (position('@' IN v_identifier) > 0 AND lower(btrim(COALESCE(driver.email, ''))) = v_identifier)
      OR (position('@' IN v_identifier) = 0 AND private.normalize_ghana_phone(driver.phone_number) = v_identifier)
    )
    AND (
      (v_identity_card IS NOT NULL AND private.normalize_ghana_card(driver.ghana_card_number) = v_identity_card)
      OR (
        v_identity_card IS NULL
        AND lower(regexp_replace(btrim(COALESCE(driver.full_name, '')), '[[:space:]]+', ' ', 'g')) = v_identity_name
      )
    )
  ORDER BY driver.created_at DESC NULLS LAST
  LIMIT 1
  FOR UPDATE;

  IF v_driver_id IS NULL THEN
    INSERT INTO private.driver_portal_pin_reset_attempts (identifier_key, failed_attempts)
    VALUES (v_identifier_key, 1)
    ON CONFLICT (identifier_key) DO UPDATE
    SET failed_attempts = CASE
          WHEN private.driver_portal_pin_reset_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
          ELSE private.driver_portal_pin_reset_attempts.failed_attempts + 1
        END,
        window_started_at = CASE
          WHEN private.driver_portal_pin_reset_attempts.window_started_at <= now() - interval '15 minutes' THEN now()
          ELSE private.driver_portal_pin_reset_attempts.window_started_at
        END,
        locked_until = CASE
          WHEN (
            CASE
              WHEN private.driver_portal_pin_reset_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
              ELSE private.driver_portal_pin_reset_attempts.failed_attempts + 1
            END
          ) >= 5 THEN now() + interval '15 minutes'
          ELSE NULL
        END;
    RETURN false;
  END IF;

  UPDATE public.drivers
  SET portal_pin = p_new_pin
  WHERE id = v_driver_id;

  DELETE FROM private.driver_portal_pin_reset_attempts
  WHERE identifier_key = v_identifier_key;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_driver_portal_pin(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_driver_portal_pin(text, text, text) TO anon, authenticated;
