CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.normalize_ghana_phone(p_phone text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $$
DECLARE
  v_digits text;
BEGIN
  v_digits := regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
  IF length(v_digits) = 10 AND left(v_digits, 1) = '0' THEN
    RETURN '233' || substr(v_digits, 2);
  END IF;
  IF length(v_digits) = 12 AND left(v_digits, 3) = '233' THEN
    RETURN v_digits;
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.normalize_ghana_card(p_card text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $$
DECLARE
  v_card text;
BEGIN
  v_card := upper(regexp_replace(COALESCE(p_card, ''), '[^A-Z0-9]', '', 'g'));
  IF v_card ~ '^GHA[0-9]{10}$' THEN
    RETURN v_card;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.normalize_ghana_phone(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.normalize_ghana_card(text) FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS drivers_normalized_phone_idx
  ON public.drivers (private.normalize_ghana_phone(phone_number))
  WHERE phone_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS drivers_normalized_ghana_card_idx
  ON public.drivers (private.normalize_ghana_card(ghana_card_number))
  WHERE ghana_card_number IS NOT NULL;

CREATE OR REPLACE FUNCTION public.check_existing_driver_application(p_phone text, p_ghana_card text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $$
DECLARE
  v_phone text;
  v_card text;
  v_full_name text;
  v_vetting_status text;
  v_both_match boolean;
BEGIN
  v_phone := private.normalize_ghana_phone(p_phone);
  v_card := private.normalize_ghana_card(p_ghana_card);
  IF v_phone IS NULL OR v_card IS NULL THEN
    RAISE EXCEPTION 'A valid Ghana phone number and Ghana Card number are required.' USING ERRCODE = '22023';
  END IF;

  SELECT d.full_name,
         d.vetting_status,
         private.normalize_ghana_phone(d.phone_number) = v_phone
           AND private.normalize_ghana_card(d.ghana_card_number) = v_card
  INTO v_full_name, v_vetting_status, v_both_match
  FROM public.drivers AS d
  WHERE private.normalize_ghana_phone(d.phone_number) = v_phone
     OR private.normalize_ghana_card(d.ghana_card_number) = v_card
  ORDER BY CASE
    WHEN private.normalize_ghana_phone(d.phone_number) = v_phone
      AND private.normalize_ghana_card(d.ghana_card_number) = v_card THEN 0
    ELSE 1
  END,
  d.created_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('exists', false, 'full_name', NULL, 'vetting_status', NULL);
  END IF;

  RETURN jsonb_build_object(
    'exists', true,
    'full_name', CASE WHEN v_both_match THEN v_full_name ELSE NULL END,
    'vetting_status', CASE WHEN v_both_match THEN v_vetting_status ELSE NULL END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_existing_driver_application(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_existing_driver_application(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_driver_application(p_application jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, storage, pg_temp
AS $$
DECLARE
  v_phone text;
  v_card text;
  v_full_name text;
  v_card_photo text;
  v_vehicle_id text;
  v_preferred_vehicle text;
  v_pin text;
  v_vehicle public.vehicles%ROWTYPE;
  v_driver_id public.drivers.id%TYPE;
BEGIN
  IF jsonb_typeof(p_application) <> 'object' THEN
    RAISE EXCEPTION 'Application details are invalid.' USING ERRCODE = '22023';
  END IF;

  v_phone := private.normalize_ghana_phone(p_application->>'phone_number');
  v_card := private.normalize_ghana_card(p_application->>'ghana_card_number');
  v_full_name := NULLIF(btrim(p_application->>'full_name'), '');
  v_card_photo := NULLIF(btrim(p_application->>'ghana_card_photo'), '');
  v_pin := p_application->>'portal_pin';
  v_vehicle_id := NULLIF(p_application->>'selected_vehicle_id', '');

  IF v_phone IS NULL OR v_card IS NULL OR v_full_name IS NULL
     OR v_card_photo IS NULL OR v_pin IS NULL OR v_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Required application details are missing or invalid.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS o
    WHERE o.bucket_id = 'ghana-card-photos'
      AND o.name = v_card_photo
  ) THEN
    RAISE EXCEPTION 'The Ghana Card photo could not be found.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('driver-phone:' || v_phone, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('driver-card:' || v_card, 0));

  IF EXISTS (
    SELECT 1
    FROM public.drivers AS d
    WHERE private.normalize_ghana_phone(d.phone_number) = v_phone
       OR private.normalize_ghana_card(d.ghana_card_number) = v_card
  ) THEN
    RAISE EXCEPTION 'APPLICATION_ALREADY_EXISTS' USING ERRCODE = '23505';
  END IF;

  IF v_vehicle_id IS NOT NULL THEN
    SELECT v.*
    INTO v_vehicle
    FROM public.vehicles AS v
    WHERE v.id::text = v_vehicle_id
      AND v.status = 'Available'
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The selected vehicle is no longer available. Choose another vehicle.' USING ERRCODE = '22023';
    END IF;
    v_preferred_vehicle := concat_ws(
      ' ',
      v_vehicle.car_year::text,
      v_vehicle.car_model,
      '—',
      COALESCE(v_vehicle.transmission, 'Automatic')
    );
  ELSE
    v_preferred_vehicle := 'Any Available Compact Vehicle';
  END IF;

  INSERT INTO public.drivers (
    full_name,
    phone_number,
    ghana_card_number,
    area_of_residence,
    license_class,
    years_experience,
    app_rating,
    preferred_car,
    payment_preference,
    deposit_ready,
    ghana_card_photo,
    has_two_guarantors,
    vetting_status,
    selected_vehicle_id,
    preferred_vehicle,
    portal_pin
  )
  VALUES (
    v_full_name,
    btrim(p_application->>'phone_number'),
    'GHA-' || substr(v_card, 4, 9) || '-' || right(v_card, 1),
    NULLIF(btrim(p_application->>'area_of_residence'), ''),
    NULLIF(btrim(p_application->>'license_class'), ''),
    NULLIF(p_application->>'years_experience', '')::integer,
    NULLIF(p_application->>'app_rating', '')::numeric,
    v_preferred_vehicle,
    NULLIF(btrim(p_application->>'payment_preference'), ''),
    NULLIF(btrim(p_application->>'deposit_ready'), ''),
    v_card_photo,
    true,
    'Pending',
    v_vehicle_id,
    v_preferred_vehicle,
    v_pin
  )
  RETURNING id INTO v_driver_id;

  RETURN jsonb_build_object('id', v_driver_id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_driver_application(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_driver_application(jsonb) TO anon, authenticated;

ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Operations manage driver records" ON public.drivers;
CREATE POLICY "Operations manage driver records"
  ON public.drivers
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Operations manage vehicle records" ON public.vehicles;
CREATE POLICY "Operations manage vehicle records"
  ON public.vehicles
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

REVOKE ALL PRIVILEGES ON TABLE public.drivers FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.drivers FROM PUBLIC, anon;
GRANT INSERT, UPDATE, DELETE ON TABLE public.drivers TO authenticated;

DO $$
DECLARE
  column_grant record;
BEGIN
  FOR column_grant IN
    SELECT DISTINCT column_name, grantee, privilege_type
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'drivers'
      AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
      AND grantee IN ('PUBLIC', 'anon')
  LOOP
    IF column_grant.grantee = 'PUBLIC' THEN
      EXECUTE format(
        'REVOKE %s (%I) ON TABLE public.drivers FROM PUBLIC',
        column_grant.privilege_type,
        column_grant.column_name
      );
    ELSE
      EXECUTE format(
        'REVOKE %s (%I) ON TABLE public.drivers FROM %I',
        column_grant.privilege_type,
        column_grant.column_name,
        column_grant.grantee
      );
    END IF;
  END LOOP;
END;
$$;

GRANT ALL PRIVILEGES ON TABLE public.vehicles TO authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.vehicles FROM PUBLIC, anon;

DO $$
DECLARE
  column_grant record;
BEGIN
  FOR column_grant IN
    SELECT DISTINCT column_name, grantee, privilege_type
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'vehicles'
      AND privilege_type = 'SELECT'
      AND grantee IN ('PUBLIC', 'anon')
  LOOP
    IF column_grant.grantee = 'PUBLIC' THEN
      EXECUTE format(
        'REVOKE SELECT (%I) ON TABLE public.vehicles FROM PUBLIC',
        column_grant.column_name
      );
    ELSE
      EXECUTE format(
        'REVOKE SELECT (%I) ON TABLE public.vehicles FROM %I',
        column_grant.column_name,
        column_grant.grantee
      );
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE VIEW public.dealer_verified_drivers
WITH (security_barrier = true)
AS
WITH verified_drivers AS (
  SELECT
    d.id,
    regexp_split_to_array(COALESCE(btrim(d.full_name), ''), '\s+') AS name_parts,
    regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g') AS phone_digits,
    regexp_replace(COALESCE(d.ghana_card_number, ''), '[^0-9]', '', 'g') AS card_digits,
    d.area_of_residence,
    d.license_class,
    d.app_rating,
    d.years_experience,
    d.payment_preference,
    d.deposit_ready,
    COALESCE(d.preferred_vehicle, d.preferred_car) AS preferred_vehicle,
    d.selected_vehicle_id
  FROM public.drivers AS d
  WHERE d.vetting_status = 'Verified'
)
SELECT
  d.id,
  CASE
    WHEN COALESCE(array_length(d.name_parts, 1), 0) < 2 THEN COALESCE(d.name_parts[1], '')
    ELSE d.name_parts[1] || ' ' ||
      upper(left(d.name_parts[array_length(d.name_parts, 1)], 1)) || '.'
  END AS display_name,
  CASE
    WHEN length(d.phone_digits) < 5 THEN '***'
    ELSE left(d.phone_digits, 3) || ' *** **' || right(d.phone_digits, 2)
  END AS masked_phone,
  d.area_of_residence,
  d.license_class,
  d.app_rating,
  d.years_experience,
  d.payment_preference,
  d.deposit_ready,
  CASE
    WHEN length(d.card_digits) >= 10 THEN 'GHA-•••••••••-' || right(d.card_digits, 1)
    ELSE 'Ghana Card on file'
  END AS masked_ghana_card,
  COALESCE(
    NULLIF(concat_ws(' ', v.car_year::text, v.car_model, '—', COALESCE(v.transmission, 'Automatic')), ''),
    d.preferred_vehicle,
    'Any Available Compact Vehicle'
  ) AS assigned_vehicle,
  v.driver_all_in_weekly AS weekly_rate,
  v.driver_all_in_monthly AS monthly_rate,
  v.initial_deposit,
  v.contract_duration_months
FROM verified_drivers AS d
LEFT JOIN public.vehicles AS v
  ON v.id::text = d.selected_vehicle_id;

REVOKE ALL PRIVILEGES ON TABLE public.dealer_verified_drivers FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.dealer_showcase_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  pin_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private.dealer_showcase_login_attempts (
  client_key text PRIMARY KEY,
  failed_attempts smallint NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

REVOKE ALL ON TABLE private.dealer_showcase_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE private.dealer_showcase_login_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_dealer_showcase_pin(p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Operations authentication is required.' USING ERRCODE = '28000';
  END IF;
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Dealer Showcase PIN must be exactly four digits.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO private.dealer_showcase_settings (singleton, pin_hash, updated_at)
  VALUES (true, crypt(p_pin, gen_salt('bf')), now())
  ON CONFLICT (singleton) DO UPDATE
  SET pin_hash = EXCLUDED.pin_hash,
      updated_at = EXCLUDED.updated_at;

  DELETE FROM private.dealer_showcase_login_attempts
  WHERE client_key IS NOT NULL;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.set_dealer_showcase_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_dealer_showcase_pin(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_dealer_showcase_pin(p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, pg_temp
AS $$
DECLARE
  v_headers jsonb;
  v_client text;
  v_client_key text;
  v_pin_hash text;
  v_locked_until timestamptz;
  v_failed_attempts smallint;
  v_drivers jsonb;
BEGIN
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Enter a valid 4-digit PIN.');
  END IF;

  v_headers := COALESCE(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_client := COALESCE(
    NULLIF(btrim(v_headers->>'cf-connecting-ip'), ''),
    NULLIF(btrim(v_headers->>'x-real-ip'), ''),
    NULLIF(btrim(split_part(COALESCE(v_headers->>'x-forwarded-for', 'unknown'), ',', 1)), ''),
    'unknown'
  );
  v_client_key := encode(digest(v_client, 'sha256'), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(v_client_key, 0));

  SELECT a.locked_until
  INTO v_locked_until
  FROM private.dealer_showcase_login_attempts AS a
  WHERE a.client_key = v_client_key;
  IF v_locked_until > clock_timestamp() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Too many incorrect attempts. Please wait 15 minutes and try again.');
  END IF;

  SELECT s.pin_hash
  INTO v_pin_hash
  FROM private.dealer_showcase_settings AS s
  WHERE s.singleton = true;
  IF v_pin_hash IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'The Dealer Showcase PIN has not been configured by Operations.');
  END IF;

  IF crypt(p_pin, v_pin_hash) <> v_pin_hash THEN
    INSERT INTO private.dealer_showcase_login_attempts (client_key, failed_attempts)
    VALUES (v_client_key, 1)
    ON CONFLICT (client_key) DO UPDATE
    SET failed_attempts = CASE
          WHEN private.dealer_showcase_login_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
          ELSE private.dealer_showcase_login_attempts.failed_attempts + 1
        END,
        window_started_at = CASE
          WHEN private.dealer_showcase_login_attempts.window_started_at <= now() - interval '15 minutes' THEN now()
          ELSE private.dealer_showcase_login_attempts.window_started_at
        END,
        locked_until = CASE
          WHEN (
            CASE
              WHEN private.dealer_showcase_login_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
              ELSE private.dealer_showcase_login_attempts.failed_attempts + 1
            END
          ) >= 8 THEN now() + interval '15 minutes'
          ELSE NULL
        END
    RETURNING failed_attempts INTO v_failed_attempts;

    IF v_failed_attempts >= 8 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Too many incorrect attempts. Please wait 15 minutes and try again.');
    END IF;
    RETURN jsonb_build_object('ok', false, 'error', 'Incorrect PIN. Try again.');
  END IF;

  DELETE FROM private.dealer_showcase_login_attempts
  WHERE client_key = v_client_key;

  SELECT COALESCE(jsonb_agg(to_jsonb(d) ORDER BY d.display_name), '[]'::jsonb)
  INTO v_drivers
  FROM public.dealer_verified_drivers AS d;

  RETURN jsonb_build_object('ok', true, 'drivers', v_drivers);
END;
$$;

REVOKE ALL ON FUNCTION public.verify_dealer_showcase_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_dealer_showcase_pin(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_driver_profile_photo(
  p_phone text,
  p_pin text,
  p_photo_url text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, private, storage, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_object_path text;
BEGIN
  IF p_photo_url IS NULL OR p_photo_url !~ '^https://girdjeiyadeuvvltyztn\.supabase\.co/storage/v1/object/public/driver-avatars/[A-Za-z0-9._/-]+$' THEN
    RAISE EXCEPTION 'Profile photo must be a public driver-avatars URL from this project.' USING ERRCODE = '22023';
  END IF;

  v_driver := private.authenticate_driver_portal(p_phone, p_pin);
  v_object_path := regexp_replace(
    p_photo_url,
    '^https://girdjeiyadeuvvltyztn\.supabase\.co/storage/v1/object/public/driver-avatars/',
    ''
  );

  IF split_part(v_object_path, '/', 1) <> v_driver.id::text
     OR array_length(string_to_array(v_object_path, '/'), 1) <> 2
     OR v_object_path ~ '\.\.'
     OR NOT EXISTS (
       SELECT 1
       FROM storage.objects AS o
       WHERE o.bucket_id = 'driver-avatars'
         AND o.name = v_object_path
     ) THEN
    RAISE EXCEPTION 'The profile photo must be an uploaded file in this drivers own avatar folder.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.drivers
  SET profile_photo_url = p_photo_url
  WHERE id = v_driver.id;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.update_driver_profile_photo(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_driver_profile_photo(text, text, text) TO anon, authenticated;

DROP POLICY IF EXISTS "Operations delete driver avatars" ON storage.objects;
CREATE POLICY "Operations delete driver avatars"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'driver-avatars');
