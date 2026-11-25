CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS driver_pin_hash text,
  ADD COLUMN IF NOT EXISTS portal_pin text,
  ADD COLUMN IF NOT EXISTS profile_photo_url text;

CREATE OR REPLACE FUNCTION public.hash_driver_portal_pin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.driver_pin_hash := NULL;
  END IF;

  IF NEW.portal_pin IS NOT NULL THEN
    IF NEW.portal_pin !~ '^[0-9]{4}$' THEN
      RAISE EXCEPTION 'Portal PIN must be exactly four digits.';
    END IF;

    NEW.driver_pin_hash := crypt(NEW.portal_pin, gen_salt('bf'));
    NEW.portal_pin := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS hash_driver_portal_pin_before_write ON public.drivers;
CREATE TRIGGER hash_driver_portal_pin_before_write
  BEFORE INSERT OR UPDATE OF portal_pin ON public.drivers
  FOR EACH ROW
  EXECUTE FUNCTION public.hash_driver_portal_pin();

REVOKE ALL ON FUNCTION public.hash_driver_portal_pin() FROM PUBLIC, anon, authenticated;
REVOKE SELECT (driver_pin_hash, portal_pin) ON TABLE public.drivers FROM PUBLIC, anon, authenticated;
REVOKE SELECT ON TABLE public.drivers FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  full_name,
  phone_number,
  ghana_card_number,
  ghana_card_photo,
  area_of_residence,
  license_class,
  app_rating,
  years_experience,
  payment_preference,
  deposit_ready,
  preferred_vehicle,
  preferred_car,
  vetting_status,
  admin_notes,
  has_two_guarantors,
  selected_vehicle_id,
  created_at
) ON TABLE public.drivers TO authenticated;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.driver_portal_login_attempts (
  phone_key text PRIMARY KEY,
  failed_attempts smallint NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);
REVOKE ALL ON TABLE private.driver_portal_login_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.authenticate_driver_portal(p_phone text, p_pin text)
RETURNS public.drivers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, private, pg_temp
AS $$
DECLARE
  v_phone_digits text;
  v_normalized_phone text;
  v_phone_key text;
  v_phone_exists boolean;
  v_locked_until timestamptz;
  v_driver public.drivers%ROWTYPE;
BEGIN
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Phone number or PIN is incorrect.' USING ERRCODE = '28000';
  END IF;

  v_phone_digits := regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
  IF length(v_phone_digits) = 10 AND left(v_phone_digits, 1) = '0' THEN
    v_normalized_phone := '233' || substr(v_phone_digits, 2);
  ELSIF length(v_phone_digits) = 12 AND left(v_phone_digits, 3) = '233' THEN
    v_normalized_phone := v_phone_digits;
  ELSE
    RAISE EXCEPTION 'Phone number or PIN is incorrect.' USING ERRCODE = '28000';
  END IF;

  v_phone_key := encode(digest(v_normalized_phone, 'sha256'), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(v_phone_key, 0));

  SELECT a.locked_until
  INTO v_locked_until
  FROM private.driver_portal_login_attempts AS a
  WHERE a.phone_key = v_phone_key;

  IF v_locked_until > clock_timestamp() THEN
    RAISE EXCEPTION 'Too many attempts. Please wait 15 minutes and try again.' USING ERRCODE = '28000';
  END IF;

  SELECT d.*
  INTO v_driver
  FROM public.drivers AS d
  WHERE CASE
    WHEN length(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g')) = 10
      AND left(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g'), 1) = '0'
      THEN '233' || substr(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g'), 2)
    ELSE regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g')
  END = v_normalized_phone
    AND (
      (d.driver_pin_hash IS NOT NULL AND crypt(p_pin, d.driver_pin_hash) = d.driver_pin_hash)
      OR right(regexp_replace(COALESCE(d.ghana_card_number, ''), '[^0-9]', '', 'g'), 4) = p_pin
    )
  ORDER BY d.created_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.drivers AS d
      WHERE CASE
        WHEN length(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g')) = 10
          AND left(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g'), 1) = '0'
          THEN '233' || substr(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g'), 2)
        ELSE regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g')
      END = v_normalized_phone
    )
    INTO v_phone_exists;

    IF v_phone_exists THEN
      INSERT INTO private.driver_portal_login_attempts (phone_key, failed_attempts)
      VALUES (v_phone_key, 1)
      ON CONFLICT (phone_key) DO UPDATE
      SET failed_attempts = CASE
            WHEN private.driver_portal_login_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
            ELSE private.driver_portal_login_attempts.failed_attempts + 1
          END,
          window_started_at = CASE
            WHEN private.driver_portal_login_attempts.window_started_at <= now() - interval '15 minutes' THEN now()
            ELSE private.driver_portal_login_attempts.window_started_at
          END,
          locked_until = CASE
            WHEN (
              CASE
                WHEN private.driver_portal_login_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
                ELSE private.driver_portal_login_attempts.failed_attempts + 1
              END
            ) >= 10 THEN now() + interval '15 minutes'
            ELSE NULL
          END;
    END IF;

    RAISE EXCEPTION 'Phone number or PIN is incorrect.' USING ERRCODE = '28000';
  END IF;

  DELETE FROM private.driver_portal_login_attempts
  WHERE phone_key = v_phone_key;

  RETURN v_driver;
END;
$$;

REVOKE ALL ON FUNCTION private.authenticate_driver_portal(text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_driver_portal_profile(p_phone text, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_vehicle_terms jsonb;
BEGIN
  v_driver := private.authenticate_driver_portal(p_phone, p_pin);

  SELECT jsonb_build_object(
    'car_model', v.car_model,
    'car_year', v.car_year,
    'transmission', v.transmission,
    'weekly_rate', v.driver_all_in_weekly,
    'monthly_rate', v.driver_all_in_monthly,
    'contract_duration_months', v.contract_duration_months,
    'initial_deposit', v.initial_deposit
  )
  INTO v_vehicle_terms
  FROM public.vehicles AS v
  WHERE v.id::text = v_driver.selected_vehicle_id
  LIMIT 1;

  RETURN jsonb_build_object(
    'id', v_driver.id,
    'full_name', v_driver.full_name,
    'phone', v_driver.phone_number,
    'area', v_driver.area_of_residence,
    'ghana_card', v_driver.ghana_card_number,
    'bolt_uber_rating', v_driver.app_rating,
    'preferred_vehicle', COALESCE(v_driver.preferred_vehicle, v_driver.preferred_car),
    'vetting_status', v_driver.vetting_status,
    'profile_photo_url', v_driver.profile_photo_url,
    'created_at', v_driver.created_at,
    'has_ghana_card_photo', v_driver.ghana_card_photo IS NOT NULL,
    'vehicle_terms', v_vehicle_terms
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_driver_profile_photo(
  p_phone text,
  p_pin text,
  p_photo_url text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $$
DECLARE
  v_driver_id public.drivers.id%TYPE;
  v_driver public.drivers%ROWTYPE;
BEGIN
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$'
    OR p_photo_url IS NULL
    OR p_photo_url !~ '^https?://[^/]+/storage/v1/object/public/driver-avatars/[A-Za-z0-9._/-]+$'
  THEN
    RAISE EXCEPTION 'Phone number, PIN, or profile photo is invalid.' USING ERRCODE = '22023';
  END IF;

  v_driver := private.authenticate_driver_portal(p_phone, p_pin);
  v_driver_id := v_driver.id;

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'driver-avatars'
      AND o.name = regexp_replace(
        p_photo_url,
        '^https?://[^/]+/storage/v1/object/public/driver-avatars/',
        ''
      )
  ) THEN
    RAISE EXCEPTION 'The uploaded profile photo could not be found.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.drivers
  SET profile_photo_url = p_photo_url
  WHERE id = v_driver_id;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.get_driver_portal_profile(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_profile(text, text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.update_driver_profile_photo(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_driver_profile_photo(text, text, text) TO anon, authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'driver-avatars',
  'driver-avatars',
  true,
  2097152,
  ARRAY['image/jpeg']::text[]
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Applicants upload driver avatars'
  ) THEN
    CREATE POLICY "Applicants upload driver avatars"
      ON storage.objects
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        bucket_id = 'driver-avatars'
        AND name ~ '^[A-Za-z0-9_-]+/[0-9a-f-]+\.jpg$'
      );
  END IF;
END;
$$;
