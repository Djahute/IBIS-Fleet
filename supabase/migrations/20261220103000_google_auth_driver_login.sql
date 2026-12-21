ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS auth_user_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS drivers_email_unique_idx
  ON public.drivers (lower(email))
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS drivers_auth_user_id_idx
  ON public.drivers (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

REVOKE SELECT (email, auth_user_id) ON TABLE public.drivers FROM PUBLIC, anon;
GRANT SELECT (email, auth_user_id) ON TABLE public.drivers TO authenticated;

DROP FUNCTION IF EXISTS public.submit_driver_application(jsonb);

CREATE OR REPLACE FUNCTION public.submit_driver_application(
  p_application jsonb,
  p_email text DEFAULT NULL,
  p_auth_user_id uuid DEFAULT NULL
)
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
  v_email text;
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
  v_email := NULLIF(lower(btrim(COALESCE(p_email, p_application->>'email', ''))), '');

  IF v_phone IS NULL OR v_card IS NULL OR v_full_name IS NULL
     OR v_card_photo IS NULL OR v_pin IS NULL OR v_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Required application details are missing or invalid.' USING ERRCODE = '22023';
  END IF;
  IF v_email IS NOT NULL AND v_email !~* '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$' THEN
    RAISE EXCEPTION 'Email address is invalid.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id = 'ghana-card-photos' AND name = v_card_photo
  ) THEN
    RAISE EXCEPTION 'The Ghana Card photo could not be found.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('driver-phone:' || v_phone, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('driver-card:' || v_card, 0));
  IF v_email IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('driver-email:' || v_email, 0));
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.drivers d
    WHERE private.normalize_ghana_phone(d.phone_number) = v_phone
       OR private.normalize_ghana_card(d.ghana_card_number) = v_card
       OR (v_email IS NOT NULL AND lower(d.email) = v_email)
  ) THEN
    RAISE EXCEPTION 'APPLICATION_ALREADY_EXISTS' USING ERRCODE = '23505';
  END IF;

  IF v_vehicle_id IS NOT NULL THEN
    SELECT v.* INTO v_vehicle
    FROM public.vehicles v
    WHERE v.id::text = v_vehicle_id AND lower(v.status) = 'available'
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The selected vehicle is no longer available. Choose another vehicle.' USING ERRCODE = '22023';
    END IF;
    v_preferred_vehicle := concat_ws(' ', v_vehicle.car_year::text, v_vehicle.car_model, '—', COALESCE(v_vehicle.transmission, 'Automatic'));
  ELSE
    v_preferred_vehicle := 'Any Available Compact Vehicle';
  END IF;

  INSERT INTO public.drivers (
    full_name, phone_number, email, auth_user_id, ghana_card_number, area_of_residence,
    license_class, years_experience, app_rating, preferred_car, payment_preference,
    deposit_ready, ghana_card_photo, has_two_guarantors, vetting_status,
    selected_vehicle_id, preferred_vehicle, portal_pin
  )
  VALUES (
    v_full_name, btrim(p_application->>'phone_number'), v_email, p_auth_user_id,
    'GHA-' || substr(v_card, 4, 9) || '-' || right(v_card, 1),
    NULLIF(btrim(p_application->>'area_of_residence'), ''),
    NULLIF(btrim(p_application->>'license_class'), ''),
    NULLIF(p_application->>'years_experience', '')::integer,
    NULLIF(p_application->>'app_rating', '')::numeric,
    v_preferred_vehicle, NULLIF(btrim(p_application->>'payment_preference'), ''),
    NULLIF(btrim(p_application->>'deposit_ready'), ''), v_card_photo, true, 'Pending',
    v_vehicle_id, v_preferred_vehicle, v_pin
  )
  RETURNING id INTO v_driver_id;

  RETURN jsonb_build_object('id', v_driver_id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_driver_application(jsonb, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_driver_application(jsonb, text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_driver_portal_profile_by_auth()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_driver public.drivers%ROWTYPE;
  v_vehicle_terms jsonb;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Google sign-in is required.' USING ERRCODE = '28000';
  END IF;
  v_email := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');

  SELECT d.* INTO v_driver
  FROM public.drivers d
  WHERE d.auth_user_id = v_user_id
     OR (v_email IS NOT NULL AND lower(d.email) = v_email)
  ORDER BY d.created_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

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
  FROM public.vehicles v
  WHERE v.id::text = v_driver.selected_vehicle_id
  LIMIT 1;

  RETURN jsonb_build_object(
    'id', v_driver.id, 'full_name', v_driver.full_name, 'phone', v_driver.phone_number,
    'area', v_driver.area_of_residence, 'ghana_card', v_driver.ghana_card_number,
    'bolt_uber_rating', v_driver.app_rating,
    'preferred_vehicle', COALESCE(v_driver.preferred_vehicle, v_driver.preferred_car),
    'vetting_status', v_driver.vetting_status, 'profile_photo_url', v_driver.profile_photo_url,
    'created_at', v_driver.created_at,
    'has_ghana_card_photo', v_driver.ghana_card_photo IS NOT NULL,
    'email', v_driver.email, 'vehicle_terms', v_vehicle_terms
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_driver_portal_profile_by_auth() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_profile_by_auth() TO authenticated;

CREATE OR REPLACE FUNCTION private.authenticate_driver_portal_identifier(p_identifier text, p_pin text)
RETURNS public.drivers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, pg_temp
AS $$
DECLARE
  v_identifier text;
  v_normalized_phone text;
  v_phone_digits text;
  v_driver public.drivers%ROWTYPE;
BEGIN
  v_identifier := btrim(COALESCE(p_identifier, ''));
  IF v_identifier = '' OR p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Identifier or PIN is incorrect.' USING ERRCODE = '28000';
  END IF;

  v_phone_digits := regexp_replace(v_identifier, '[^0-9]', '', 'g');
  IF position('@' in v_identifier) = 0 AND length(v_phone_digits) = 10 AND left(v_phone_digits, 1) = '0' THEN
    v_normalized_phone := '233' || substr(v_phone_digits, 2);
  ELSIF position('@' in v_identifier) = 0 AND length(v_phone_digits) = 12 AND left(v_phone_digits, 3) = '233' THEN
    v_normalized_phone := v_phone_digits;
  ELSE
    v_normalized_phone := NULL;
  END IF;

  SELECT d.*
  INTO v_driver
  FROM public.drivers d
  WHERE (
    position('@' in v_identifier) > 0
      AND lower(d.email) = lower(v_identifier)
  ) OR (
    v_normalized_phone IS NOT NULL
      AND CASE
        WHEN length(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g')) = 10
          AND left(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g'), 1) = '0'
        THEN '233' || substr(regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g'), 2)
        ELSE regexp_replace(COALESCE(d.phone_number, ''), '[^0-9]', '', 'g')
      END = v_normalized_phone
  )
  AND (
    (d.driver_pin_hash IS NOT NULL AND crypt(p_pin, d.driver_pin_hash) = d.driver_pin_hash)
    OR right(regexp_replace(COALESCE(d.ghana_card_number, ''), '[^0-9]', '', 'g'), 4) = p_pin
  )
  ORDER BY d.created_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Identifier or PIN is incorrect.' USING ERRCODE = '28000';
  END IF;
  RETURN v_driver;
END;
$$;

REVOKE ALL ON FUNCTION private.authenticate_driver_portal_identifier(text, text) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.get_driver_portal_profile(text, text);

CREATE OR REPLACE FUNCTION public.get_driver_portal_profile(p_identifier text, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_vehicle_terms jsonb;
BEGIN
  v_driver := private.authenticate_driver_portal_identifier(p_identifier, p_pin);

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
  FROM public.vehicles v
  WHERE v.id::text = v_driver.selected_vehicle_id
  LIMIT 1;

  RETURN jsonb_build_object(
    'id', v_driver.id, 'full_name', v_driver.full_name, 'phone', v_driver.phone_number,
    'area', v_driver.area_of_residence, 'ghana_card', v_driver.ghana_card_number,
    'bolt_uber_rating', v_driver.app_rating,
    'preferred_vehicle', COALESCE(v_driver.preferred_vehicle, v_driver.preferred_car),
    'vetting_status', v_driver.vetting_status, 'profile_photo_url', v_driver.profile_photo_url,
    'created_at', v_driver.created_at,
    'has_ghana_card_photo', v_driver.ghana_card_photo IS NOT NULL,
    'email', v_driver.email, 'vehicle_terms', v_vehicle_terms
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_driver_portal_profile(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_profile(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_driver_profile_photo_by_auth(p_photo_url text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_email text;
  v_driver_id public.drivers.id%TYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Google sign-in is required.' USING ERRCODE = '28000';
  END IF;
  v_email := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
  IF p_photo_url IS NULL OR p_photo_url !~ '^https?://[^/]+/storage/v1/object/public/driver-avatars/[A-Za-z0-9._/-]+$' THEN
    RAISE EXCEPTION 'Profile photo is invalid.' USING ERRCODE = '22023';
  END IF;

  SELECT d.id INTO v_driver_id
  FROM public.drivers d
  WHERE d.auth_user_id = v_user_id
     OR (v_email IS NOT NULL AND lower(d.email) = v_email)
  ORDER BY d.created_at DESC NULLS LAST
  LIMIT 1;
  IF v_driver_id IS NULL THEN
    RAISE EXCEPTION 'Driver profile was not found.' USING ERRCODE = '28000';
  END IF;

  UPDATE public.drivers SET profile_photo_url = p_photo_url WHERE id = v_driver_id;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.update_driver_profile_photo_by_auth(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_driver_profile_photo_by_auth(text) TO authenticated;
