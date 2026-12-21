DO $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', 'operations_admin')
  WHERE lower(email) = lower('steinmetzdust@gmail.com');

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one Operations account for steinmetzdust@gmail.com; updated % rows.', v_updated;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_operations_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth, pg_temp
AS $$
  SELECT COALESCE(auth.jwt()->'app_metadata'->>'role' = 'operations_admin', false);
$$;

REVOKE ALL ON FUNCTION private.is_operations_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_operations_admin() TO authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;

ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traffitech_cameras ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.drivers FROM PUBLIC, anon;
REVOKE ALL PRIVILEGES ON TABLE public.vehicles FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.drivers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.vehicles TO authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.dealer_verified_drivers FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  column_grant record;
BEGIN
  FOR column_grant IN
    SELECT DISTINCT table_name, column_name, grantee, privilege_type
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name IN ('drivers', 'vehicles')
      AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
      AND grantee IN ('PUBLIC', 'anon')
  LOOP
    IF column_grant.grantee = 'PUBLIC' THEN
      EXECUTE format(
        'REVOKE %s (%I) ON TABLE public.%I FROM PUBLIC',
        column_grant.privilege_type,
        column_grant.column_name,
        column_grant.table_name
      );
    ELSE
      EXECUTE format(
        'REVOKE %s (%I) ON TABLE public.%I FROM %I',
        column_grant.privilege_type,
        column_grant.column_name,
        column_grant.table_name,
        column_grant.grantee
      );
    END IF;
  END LOOP;
END;
$$;

UPDATE storage.buckets
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg']::text[]
WHERE id = 'ghana-card-photos';

UPDATE storage.buckets
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg']::text[]
WHERE id IN ('vehicle-photos', 'driver-avatars');

DO $$
DECLARE
  existing_policy record;
BEGIN
  FOR existing_policy IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('drivers', 'vehicles', 'sos_alerts', 'traffitech_cameras')
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON public.%I',
      existing_policy.policyname,
      existing_policy.tablename
    );
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS "Operations manage driver records" ON public.drivers;
DROP POLICY IF EXISTS "Operations delete driver applications" ON public.drivers;
CREATE POLICY "Operations manage driver records"
  ON public.drivers
  FOR ALL
  TO authenticated
  USING (private.is_operations_admin())
  WITH CHECK (private.is_operations_admin());

DROP POLICY IF EXISTS "Operations manage vehicle records" ON public.vehicles;
CREATE POLICY "Operations manage vehicle records"
  ON public.vehicles
  FOR ALL
  TO authenticated
  USING (private.is_operations_admin())
  WITH CHECK (private.is_operations_admin());

DROP POLICY IF EXISTS sos_alerts_admin_select ON public.sos_alerts;
DROP POLICY IF EXISTS sos_alerts_admin_update ON public.sos_alerts;
DROP POLICY IF EXISTS sos_alerts_admin_delete ON public.sos_alerts;
CREATE POLICY sos_alerts_admin_select
  ON public.sos_alerts
  FOR SELECT
  TO authenticated
  USING (private.is_operations_admin());
CREATE POLICY sos_alerts_admin_update
  ON public.sos_alerts
  FOR UPDATE
  TO authenticated
  USING (private.is_operations_admin())
  WITH CHECK (private.is_operations_admin());
CREATE POLICY sos_alerts_admin_delete
  ON public.sos_alerts
  FOR DELETE
  TO authenticated
  USING (private.is_operations_admin());

DROP POLICY IF EXISTS traffitech_cameras_public_verified_select ON public.traffitech_cameras;
DROP POLICY IF EXISTS traffitech_cameras_admin_manage ON public.traffitech_cameras;
CREATE POLICY traffitech_cameras_public_verified_select
  ON public.traffitech_cameras
  FOR SELECT
  TO anon, authenticated
  USING (verified = true);
CREATE POLICY traffitech_cameras_admin_manage
  ON public.traffitech_cameras
  FOR ALL
  TO authenticated
  USING (private.is_operations_admin())
  WITH CHECK (private.is_operations_admin());

DROP POLICY IF EXISTS "Operations view Ghana Card photos" ON storage.objects;
CREATE POLICY "Operations view Ghana Card photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'ghana-card-photos' AND private.is_operations_admin());

DROP POLICY IF EXISTS "Applicants upload Ghana Card photos" ON storage.objects;
CREATE POLICY "Applicants upload Ghana Card photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'ghana-card-photos'
    AND name ~ '^[0-9a-f-]{36}\.jpg$'
  );

DROP POLICY IF EXISTS "Operations delete Ghana Card photos" ON storage.objects;
CREATE POLICY "Operations delete Ghana Card photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'ghana-card-photos' AND private.is_operations_admin());

DROP POLICY IF EXISTS "Operations upload vehicle photos" ON storage.objects;
CREATE POLICY "Operations upload vehicle photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'vehicle-photos' AND private.is_operations_admin());

DROP POLICY IF EXISTS "Operations delete vehicle photos" ON storage.objects;
CREATE POLICY "Operations delete vehicle photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'vehicle-photos' AND private.is_operations_admin());

DROP POLICY IF EXISTS "Operations delete driver avatars" ON storage.objects;
CREATE POLICY "Operations delete driver avatars"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'driver-avatars' AND private.is_operations_admin());

CREATE TABLE IF NOT EXISTS private.driver_portal_identifier_attempts (
  identifier_key text PRIMARY KEY,
  failed_attempts smallint NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);
REVOKE ALL ON TABLE private.driver_portal_identifier_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.record_driver_portal_failure(p_identifier_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private, pg_temp
AS $$
BEGIN
  INSERT INTO private.driver_portal_identifier_attempts (
    identifier_key, failed_attempts, window_started_at
  )
  VALUES (p_identifier_key, 1, now())
  ON CONFLICT (identifier_key) DO UPDATE
  SET failed_attempts = CASE
        WHEN private.driver_portal_identifier_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
        ELSE private.driver_portal_identifier_attempts.failed_attempts + 1
      END,
      window_started_at = CASE
        WHEN private.driver_portal_identifier_attempts.window_started_at <= now() - interval '15 minutes' THEN now()
        ELSE private.driver_portal_identifier_attempts.window_started_at
      END,
      locked_until = CASE
        WHEN (
          CASE
            WHEN private.driver_portal_identifier_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
            ELSE private.driver_portal_identifier_attempts.failed_attempts + 1
          END
        ) >= 10 THEN now() + interval '15 minutes'
        ELSE NULL
      END;
END;
$$;
REVOKE ALL ON FUNCTION private.record_driver_portal_failure(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.authenticate_driver_portal(p_phone text, p_pin text)
RETURNS public.drivers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, private, pg_temp
AS $$
DECLARE
  v_normalized_phone text;
  v_identifier_key text;
  v_locked_until timestamptz;
  v_driver public.drivers%ROWTYPE;
BEGIN
  v_normalized_phone := private.normalize_ghana_phone(p_phone);
  v_identifier_key := encode(
    digest('phone:' || COALESCE(v_normalized_phone, lower(btrim(COALESCE(p_phone, '')))), 'sha256'),
    'hex'
  );
  PERFORM pg_advisory_xact_lock(hashtextextended(v_identifier_key, 0));

  SELECT a.locked_until INTO v_locked_until
  FROM private.driver_portal_identifier_attempts AS a
  WHERE a.identifier_key = v_identifier_key;
  IF v_locked_until IS NOT NULL AND v_locked_until > clock_timestamp() THEN
    RETURN NULL;
  END IF;

  IF v_normalized_phone IS NULL OR p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    PERFORM private.record_driver_portal_failure(v_identifier_key);
    RETURN NULL;
  END IF;

  SELECT d.* INTO v_driver
  FROM public.drivers AS d
  WHERE private.normalize_ghana_phone(d.phone_number) = v_normalized_phone
    AND d.driver_pin_hash IS NOT NULL
    AND crypt(p_pin, d.driver_pin_hash) = d.driver_pin_hash
  ORDER BY d.created_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    PERFORM private.record_driver_portal_failure(v_identifier_key);
    RETURN NULL;
  END IF;

  DELETE FROM private.driver_portal_identifier_attempts
  WHERE identifier_key = v_identifier_key;
  RETURN v_driver;
END;
$$;
REVOKE ALL ON FUNCTION private.authenticate_driver_portal(text, text) FROM PUBLIC, anon, authenticated;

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
  v_identifier_key text;
  v_locked_until timestamptz;
  v_driver public.drivers%ROWTYPE;
BEGIN
  v_identifier := btrim(COALESCE(p_identifier, ''));
  v_phone_digits := regexp_replace(v_identifier, '[^0-9]', '', 'g');
  IF position('@' in v_identifier) > 0 THEN
    v_identifier_key := encode(digest('email:' || lower(v_identifier), 'sha256'), 'hex');
  ELSE
    v_normalized_phone := private.normalize_ghana_phone(v_identifier);
    v_identifier_key := encode(
      digest('phone:' || COALESCE(v_normalized_phone, lower(v_identifier)), 'sha256'),
      'hex'
    );
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_identifier_key, 0));

  SELECT a.locked_until INTO v_locked_until
  FROM private.driver_portal_identifier_attempts AS a
  WHERE a.identifier_key = v_identifier_key;
  IF v_locked_until IS NOT NULL AND v_locked_until > clock_timestamp() THEN
    RETURN NULL;
  END IF;

  IF v_identifier = '' OR p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    PERFORM private.record_driver_portal_failure(v_identifier_key);
    RETURN NULL;
  END IF;

  SELECT d.* INTO v_driver
  FROM public.drivers AS d
  WHERE ((
      position('@' in v_identifier) > 0
      AND lower(d.email) = lower(v_identifier)
    ) OR (
      position('@' in v_identifier) = 0
      AND v_normalized_phone IS NOT NULL
      AND private.normalize_ghana_phone(d.phone_number) = v_normalized_phone
    ))
    AND d.driver_pin_hash IS NOT NULL
    AND crypt(p_pin, d.driver_pin_hash) = d.driver_pin_hash
  ORDER BY d.created_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    PERFORM private.record_driver_portal_failure(v_identifier_key);
    RETURN NULL;
  END IF;

  DELETE FROM private.driver_portal_identifier_attempts
  WHERE identifier_key = v_identifier_key;
  RETURN v_driver;
END;
$$;
REVOKE ALL ON FUNCTION private.authenticate_driver_portal_identifier(text, text) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.get_driver_portal_profile(text, text);
CREATE FUNCTION public.get_driver_portal_profile(p_identifier text, p_pin text)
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
  IF v_driver.id IS NULL THEN
    RETURN jsonb_build_object(
      'auth_error',
      'Identifier or PIN is incorrect, or too many attempts were made. Please wait 15 minutes and try again.'
    );
  END IF;

  SELECT jsonb_build_object(
    'car_model', v.car_model,
    'car_year', v.car_year,
    'transmission', v.transmission,
    'weekly_rate', v.driver_all_in_weekly,
    'monthly_rate', v.driver_all_in_monthly,
    'contract_duration_months', v.contract_duration_months,
    'initial_deposit', v.initial_deposit,
    'vehicle_category', v.vehicle_category,
    'condition', v.condition,
    'specs_summary', v.specs_summary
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
    'email', v_driver.email,
    'vehicle_category', v_driver.vehicle_category,
    'vehicle_condition', v_driver.vehicle_condition,
    'ev_charging_ready', v_driver.ev_charging_ready,
    'vehicle_terms', v_vehicle_terms
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_driver_portal_profile(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_profile(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_driver_portal_profile_by_auth()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
  v_driver public.drivers%ROWTYPE;
  v_vehicle_terms jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Google sign-in is required.' USING ERRCODE = '28000';
  END IF;

  SELECT d.* INTO v_driver
  FROM public.drivers AS d
  WHERE d.auth_user_id = v_user_id
     OR (d.auth_user_id IS NULL AND v_email IS NOT NULL AND lower(d.email) = v_email)
  ORDER BY CASE WHEN d.auth_user_id = v_user_id THEN 0 ELSE 1 END,
           d.created_at DESC NULLS LAST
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
    'email', v_driver.email,
    'vehicle_category', v_driver.vehicle_category,
    'vehicle_condition', v_driver.vehicle_condition,
    'ev_charging_ready', v_driver.ev_charging_ready,
    'vehicle_terms', v_vehicle_terms
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_driver_portal_profile_by_auth() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_profile_by_auth() TO authenticated;

WITH duplicate_links AS (
  SELECT ctid,
         row_number() OVER (PARTITION BY auth_user_id ORDER BY created_at DESC NULLS LAST, id DESC) AS position
  FROM public.drivers
  WHERE auth_user_id IS NOT NULL
)
UPDATE public.drivers AS d
SET auth_user_id = NULL
FROM duplicate_links AS links
WHERE d.ctid = links.ctid
  AND links.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS drivers_auth_user_id_unique_idx
  ON public.drivers (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.submit_driver_application(jsonb, text, uuid);
CREATE FUNCTION public.submit_driver_application(
  p_application jsonb,
  p_email text DEFAULT NULL,
  p_auth_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, storage, pg_temp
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
  v_auth_user_id uuid := auth.uid();
  v_auth_email text := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
  v_vehicle public.vehicles%ROWTYPE;
  v_driver_id public.drivers.id%TYPE;
  v_category text;
  v_condition text;
  v_ev_ready boolean;
BEGIN
  IF jsonb_typeof(p_application) <> 'object' THEN
    RAISE EXCEPTION 'Application details are invalid.' USING ERRCODE = '22023';
  END IF;

  IF p_auth_user_id IS NOT NULL AND p_auth_user_id IS DISTINCT FROM v_auth_user_id THEN
    RAISE EXCEPTION 'The authenticated account does not match the application.' USING ERRCODE = '28000';
  END IF;

  v_phone := private.normalize_ghana_phone(p_application->>'phone_number');
  v_card := private.normalize_ghana_card(p_application->>'ghana_card_number');
  v_full_name := NULLIF(btrim(p_application->>'full_name'), '');
  v_card_photo := NULLIF(btrim(p_application->>'ghana_card_photo'), '');
  v_pin := p_application->>'portal_pin';
  v_vehicle_id := NULLIF(p_application->>'selected_vehicle_id', '');
  v_email := NULLIF(lower(btrim(COALESCE(p_email, p_application->>'email', ''))), '');
  v_category := COALESCE(NULLIF(btrim(p_application->>'vehicle_category'), ''), 'Compact Car');
  v_condition := COALESCE(NULLIF(btrim(p_application->>'vehicle_condition'), ''), 'Slightly Used');
  v_ev_ready := lower(COALESCE(NULLIF(p_application->>'ev_charging_ready', ''), 'false')) IN ('true', '1', 'yes');

  IF v_auth_user_id IS NOT NULL AND v_auth_email IS NOT NULL AND v_email IS DISTINCT FROM v_auth_email THEN
    RAISE EXCEPTION 'The application email must match the signed-in account.' USING ERRCODE = '28000';
  END IF;
  IF v_auth_user_id IS NOT NULL THEN
    v_email := COALESCE(v_auth_email, v_email);
  END IF;
  IF v_phone IS NULL OR v_card IS NULL OR v_full_name IS NULL
     OR v_card_photo IS NULL OR v_pin IS NULL OR v_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Required application details are missing or invalid.' USING ERRCODE = '22023';
  END IF;
  IF v_email IS NOT NULL AND v_email !~* '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$' THEN
    RAISE EXCEPTION 'Email address is invalid.' USING ERRCODE = '22023';
  END IF;
  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike')
     OR v_condition NOT IN ('Brand New', 'Slightly Used') THEN
    RAISE EXCEPTION 'Vehicle preferences are invalid.' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(btrim(p_application->>'guarantor_1_name'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_phone'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_relationship'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_occupation'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_name'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_phone'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_relationship'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_occupation'), '') IS NULL THEN
    RAISE EXCEPTION 'Two complete guarantor records are required.' USING ERRCODE = '22023';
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
    SELECT 1 FROM public.drivers AS d
    WHERE private.normalize_ghana_phone(d.phone_number) = v_phone
       OR private.normalize_ghana_card(d.ghana_card_number) = v_card
       OR (v_email IS NOT NULL AND lower(d.email) = v_email)
  ) THEN
    RAISE EXCEPTION 'APPLICATION_ALREADY_EXISTS' USING ERRCODE = '23505';
  END IF;

  IF v_vehicle_id IS NOT NULL THEN
    SELECT v.* INTO v_vehicle
    FROM public.vehicles AS v
    WHERE v.id::text = v_vehicle_id
      AND lower(v.status) = 'available'
      AND lower(v.approval_status) = 'approved'
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The selected vehicle is no longer available. Choose another vehicle.' USING ERRCODE = '22023';
    END IF;
    v_category := v_vehicle.vehicle_category;
    v_condition := v_vehicle.condition;
    v_preferred_vehicle := concat_ws(' ', v_vehicle.car_year::text, v_vehicle.car_model, '—', COALESCE(v_vehicle.transmission, 'Automatic'));
  ELSE
    v_preferred_vehicle := COALESCE(NULLIF(btrim(p_application->>'preferred_vehicle'), ''), 'Any Available Compact Vehicle');
  END IF;

  INSERT INTO public.drivers (
    full_name, phone_number, email, auth_user_id, ghana_card_number, area_of_residence,
    license_class, years_experience, app_rating, preferred_car, payment_preference,
    deposit_ready, ghana_card_photo, has_two_guarantors, vetting_status,
    selected_vehicle_id, preferred_vehicle, portal_pin,
    guarantor_1_name, guarantor_1_phone, guarantor_1_relationship, guarantor_1_occupation,
    guarantor_2_name, guarantor_2_phone, guarantor_2_relationship, guarantor_2_occupation,
    vehicle_category, vehicle_condition, ev_charging_ready
  )
  VALUES (
    v_full_name, btrim(p_application->>'phone_number'), v_email, v_auth_user_id,
    'GHA-' || substr(v_card, 4, 9) || '-' || right(v_card, 1),
    NULLIF(btrim(p_application->>'area_of_residence'), ''),
    NULLIF(btrim(p_application->>'license_class'), ''),
    NULLIF(p_application->>'years_experience', '')::integer,
    NULLIF(p_application->>'app_rating', '')::numeric,
    v_preferred_vehicle,
    NULLIF(btrim(p_application->>'payment_preference'), ''),
    NULLIF(btrim(p_application->>'deposit_ready'), ''),
    v_card_photo, true, 'Pending', v_vehicle_id, v_preferred_vehicle, v_pin,
    NULLIF(btrim(p_application->>'guarantor_1_name'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_phone'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_relationship'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_occupation'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_name'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_phone'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_relationship'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_occupation'), ''),
    v_category, v_condition, v_ev_ready
  )
  RETURNING id INTO v_driver_id;

  RETURN jsonb_build_object('id', v_driver_id::text);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_driver_application(jsonb, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_driver_application(jsonb, text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.trigger_driver_sos(
  p_phone text,
  p_pin text,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_vehicle public.vehicles%ROWTYPE;
  v_vehicle_summary text;
  v_dealer_phone text;
  v_maps_url text;
  v_alert_id uuid;
BEGIN
  IF p_latitude IS NULL OR p_latitude NOT BETWEEN -90 AND 90
     OR p_longitude IS NULL OR p_longitude NOT BETWEEN -180 AND 180
     OR p_accuracy IS NULL OR p_accuracy < 0 OR p_accuracy > 10000 THEN
    RAISE EXCEPTION 'A valid GPS location and accuracy are required.' USING ERRCODE = '22023';
  END IF;

  v_driver := private.authenticate_driver_portal(p_phone, p_pin);
  IF v_driver.id IS NULL THEN
    RETURN jsonb_build_object('auth_error', 'Phone number or PIN is incorrect, or too many attempts were made.');
  END IF;

  v_vehicle_summary := COALESCE(
    NULLIF(btrim(v_driver.preferred_vehicle), ''),
    NULLIF(btrim(v_driver.preferred_car), '')
  );
  IF v_driver.selected_vehicle_id IS NOT NULL THEN
    SELECT vehicle.* INTO v_vehicle
    FROM public.vehicles AS vehicle
    WHERE vehicle.id::text = v_driver.selected_vehicle_id
    LIMIT 1;
    IF FOUND THEN
      v_vehicle_summary := concat_ws(
        ' ', v_vehicle.car_year::text, v_vehicle.car_model, '—', COALESCE(v_vehicle.transmission, 'Automatic')
      );
      IF v_driver.vetting_status = 'Placed' THEN
        v_dealer_phone := v_vehicle.dealer_phone;
      END IF;
    END IF;
  END IF;

  v_maps_url := format('https://www.google.com/maps?q=%s,%s', p_latitude, p_longitude);
  PERFORM pg_advisory_xact_lock(hashtextextended('driver-sos:' || v_driver.id::text, 0));
  SELECT alert.id INTO v_alert_id
  FROM public.sos_alerts AS alert
  WHERE alert.driver_id = v_driver.id AND alert.status = 'active'
  LIMIT 1;

  IF FOUND THEN
    UPDATE public.sos_alerts
    SET latitude = p_latitude, longitude = p_longitude, accuracy_meters = p_accuracy,
        google_maps_url = v_maps_url, vehicle_summary = v_vehicle_summary
    WHERE id = v_alert_id;
  ELSE
    INSERT INTO public.sos_alerts (
      driver_id, driver_name, driver_phone, vehicle_summary, latitude, longitude,
      accuracy_meters, google_maps_url
    )
    VALUES (
      v_driver.id, v_driver.full_name, v_driver.phone_number, v_vehicle_summary,
      p_latitude, p_longitude, p_accuracy, v_maps_url
    )
    RETURNING id INTO v_alert_id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_alert_id, 'google_maps_url', v_maps_url,
    'dealer_phone', NULLIF(btrim(v_dealer_phone), ''), 'vehicle_summary', v_vehicle_summary
  );
END;
$$;
REVOKE ALL ON FUNCTION public.trigger_driver_sos(text, text, double precision, double precision, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trigger_driver_sos(text, text, double precision, double precision, numeric) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.report_traffitech_camera(
  p_phone text,
  p_pin text,
  p_location_name text,
  p_latitude double precision,
  p_longitude double precision,
  p_speed_limit_kmh integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_camera public.traffitech_cameras%ROWTYPE;
BEGIN
  v_driver := private.authenticate_driver_portal(p_phone, p_pin);
  IF v_driver.id IS NULL THEN
    RETURN jsonb_build_object('auth_error', 'Phone number or PIN is incorrect, or too many attempts were made.');
  END IF;
  IF v_driver.vetting_status NOT IN ('Verified', 'Placed') THEN
    RAISE EXCEPTION 'Only verified or placed drivers can report a camera.' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(btrim(p_location_name), '') IS NULL OR length(btrim(p_location_name)) > 120
     OR p_latitude IS NULL OR p_latitude NOT BETWEEN -90 AND 90
     OR p_longitude IS NULL OR p_longitude NOT BETWEEN -180 AND 180
     OR p_speed_limit_kmh IS NULL OR p_speed_limit_kmh NOT IN (50, 90) THEN
    RAISE EXCEPTION 'Camera location details are invalid.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.traffitech_cameras (
    location_name, latitude, longitude, speed_limit_kmh, verified, reported_by_driver_id
  )
  VALUES (
    btrim(p_location_name), p_latitude, p_longitude, p_speed_limit_kmh, true, v_driver.id
  )
  ON CONFLICT (location_name, latitude, longitude)
  DO UPDATE SET
    speed_limit_kmh = EXCLUDED.speed_limit_kmh,
    verified = true,
    reported_by_driver_id = EXCLUDED.reported_by_driver_id
  RETURNING * INTO v_camera;

  RETURN jsonb_build_object('camera', to_jsonb(v_camera));
END;
$$;
REVOKE ALL ON FUNCTION public.report_traffitech_camera(text, text, text, double precision, double precision, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.report_traffitech_camera(text, text, text, double precision, double precision, integer) TO anon, authenticated;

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
  v_driver := private.authenticate_driver_portal(p_phone, p_pin);
  IF v_driver.id IS NULL THEN
    RETURN false;
  END IF;
  IF p_photo_url IS NULL OR p_photo_url !~ '^https://girdjeiyadeuvvltyztn\.supabase\.co/storage/v1/object/public/driver-avatars/[A-Za-z0-9._/-]+$' THEN
    RAISE EXCEPTION 'Profile photo must be a public driver-avatars URL from this project.' USING ERRCODE = '22023';
  END IF;

  v_object_path := regexp_replace(
    p_photo_url,
    '^https://girdjeiyadeuvvltyztn\.supabase\.co/storage/v1/object/public/driver-avatars/',
    ''
  );
  IF split_part(v_object_path, '/', 1) <> v_driver.id::text
     OR array_length(string_to_array(v_object_path, '/'), 1) <> 2
     OR v_object_path ~ '\.\.'
     OR NOT EXISTS (
       SELECT 1 FROM storage.objects AS o
       WHERE o.bucket_id = 'driver-avatars' AND o.name = v_object_path
     ) THEN
    RAISE EXCEPTION 'The profile photo must be an uploaded file in this drivers own avatar folder.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.drivers SET profile_photo_url = p_photo_url WHERE id = v_driver.id;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.update_driver_profile_photo(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_driver_profile_photo(text, text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_driver_profile_photo_by_auth(p_photo_url text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, storage, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
  v_driver_id public.drivers.id%TYPE;
  v_object_path text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Google sign-in is required.' USING ERRCODE = '28000';
  END IF;
  IF p_photo_url IS NULL OR p_photo_url !~ '^https://girdjeiyadeuvvltyztn\.supabase\.co/storage/v1/object/public/driver-avatars/[A-Za-z0-9._/-]+$' THEN
    RAISE EXCEPTION 'Profile photo must be a public driver-avatars URL from this project.' USING ERRCODE = '22023';
  END IF;

  SELECT d.id INTO v_driver_id
  FROM public.drivers AS d
  WHERE d.auth_user_id = v_user_id
     OR (d.auth_user_id IS NULL AND v_email IS NOT NULL AND lower(d.email) = v_email)
  ORDER BY CASE WHEN d.auth_user_id = v_user_id THEN 0 ELSE 1 END,
           d.created_at DESC NULLS LAST
  LIMIT 1;
  IF v_driver_id IS NULL THEN
    RAISE EXCEPTION 'Driver profile was not found.' USING ERRCODE = '28000';
  END IF;

  v_object_path := regexp_replace(
    p_photo_url,
    '^https://girdjeiyadeuvvltyztn\.supabase\.co/storage/v1/object/public/driver-avatars/',
    ''
  );
  IF split_part(v_object_path, '/', 1) <> v_driver_id::text
     OR array_length(string_to_array(v_object_path, '/'), 1) <> 2
     OR v_object_path ~ '\.\.'
     OR NOT EXISTS (
       SELECT 1 FROM storage.objects AS o
       WHERE o.bucket_id = 'driver-avatars' AND o.name = v_object_path
     ) THEN
    RAISE EXCEPTION 'The profile photo must be uploaded to this drivers own avatar folder.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.drivers SET profile_photo_url = p_photo_url WHERE id = v_driver_id;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.update_driver_profile_photo_by_auth(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_driver_profile_photo_by_auth(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_dealer_showcase_pin(p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, extensions, private, pg_temp
AS $$
BEGIN
  IF NOT private.is_operations_admin() THEN
    RAISE EXCEPTION 'Operations administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Dealer Showcase PIN must be exactly four digits.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO private.dealer_showcase_settings (singleton, pin_hash, updated_at)
  VALUES (true, crypt(p_pin, gen_salt('bf')), now())
  ON CONFLICT (singleton) DO UPDATE
  SET pin_hash = EXCLUDED.pin_hash, updated_at = EXCLUDED.updated_at;
  DELETE FROM private.dealer_showcase_login_attempts WHERE client_key IS NOT NULL;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.set_dealer_showcase_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_dealer_showcase_pin(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_owner_vehicle(
  p_owner_type text,
  p_dealer_name text,
  p_dealer_phone text,
  p_lot_location text,
  p_vehicle_category text,
  p_condition text,
  p_make_model_year text,
  p_specs_summary text,
  p_base_deposit numeric,
  p_base_weekly_rate numeric,
  p_contract_months integer,
  p_insurance_gps_terms text,
  p_owner_ghana_card text DEFAULT NULL,
  p_plate_number text DEFAULT NULL,
  p_owner_home_address text DEFAULT NULL,
  p_digital_address text DEFAULT NULL,
  p_diaspora_country text DEFAULT NULL,
  p_overseas_home_address text DEFAULT NULL,
  p_local_caretaker_name text DEFAULT NULL,
  p_local_caretaker_phone text DEFAULT NULL,
  p_has_form_c boolean DEFAULT false,
  p_has_commercial_insurance boolean DEFAULT false,
  p_has_gps_tracker boolean DEFAULT false,
  p_inspection_lat double precision DEFAULT NULL,
  p_inspection_lng double precision DEFAULT NULL,
  p_google_maps_url text DEFAULT NULL,
  p_diaspora_owner_name text DEFAULT NULL,
  p_diaspora_owner_phone text DEFAULT NULL,
  p_diaspora_owner_email text DEFAULT NULL,
  p_diaspora_postal_code text DEFAULT NULL,
  p_photo_url text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, storage, extensions, pg_temp
AS $$
DECLARE
  v_id text;
  v_year integer;
  v_model text;
  v_owner_type text;
  v_category text;
  v_condition text;
  v_phone text;
  v_phone_key text;
BEGIN
  v_owner_type := btrim(COALESCE(p_owner_type, ''));
  v_category := btrim(COALESCE(p_vehicle_category, ''));
  v_condition := btrim(COALESCE(p_condition, ''));
  v_phone := regexp_replace(
    COALESCE(NULLIF(btrim(p_diaspora_owner_phone), ''), NULLIF(btrim(p_dealer_phone), ''), ''),
    '[^0-9]', '', 'g'
  );

  IF v_phone = '' THEN
    RAISE EXCEPTION 'A contact phone number is required.' USING ERRCODE = '22023';
  END IF;
  v_phone_key := encode(digest(v_phone, 'sha256'), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(v_phone_key, 0));
  IF EXISTS (
    SELECT 1 FROM private.owner_submission_attempts AS a
    WHERE a.phone_key = v_phone_key AND a.locked_until > clock_timestamp()
  ) THEN
    RAISE EXCEPTION 'Too many submissions. Please wait 15 minutes and try again.' USING ERRCODE = '42501';
  END IF;

  IF v_owner_type NOT IN ('Private Car Owner (Ghana)', 'Private Motorbike Owner (Ghana)', 'Diaspora / Overseas Vehicle Owner', 'Commercial Dealership / Lot') THEN
    RAISE EXCEPTION 'Invalid owner type.' USING ERRCODE = '22023';
  END IF;
  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike') THEN
    RAISE EXCEPTION 'Invalid vehicle category.' USING ERRCODE = '22023';
  END IF;
  IF v_condition NOT IN ('Brand New', 'Slightly Used') THEN
    RAISE EXCEPTION 'Invalid vehicle condition.' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(COALESCE(NULLIF(btrim(p_diaspora_owner_name), ''), NULLIF(btrim(p_dealer_name), '')), '') IS NULL
     OR NULLIF(btrim(COALESCE(p_lot_location, '')), '') IS NULL
     OR NULLIF(btrim(COALESCE(p_make_model_year, '')), '') IS NULL
     OR p_base_deposit IS NULL OR p_base_weekly_rate IS NULL
     OR p_base_deposit < 0 OR p_base_weekly_rate < 0
     OR p_contract_months IS NULL OR p_contract_months NOT BETWEEN 1 AND 120
     OR NULLIF(btrim(COALESCE(p_insurance_gps_terms, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Required vehicle and commercial-readiness details are missing or invalid.' USING ERRCODE = '22023';
  END IF;
  IF p_inspection_lat IS NOT NULL AND p_inspection_lat NOT BETWEEN -90 AND 90 THEN
    RAISE EXCEPTION 'Inspection latitude is invalid.' USING ERRCODE = '22023';
  END IF;
  IF p_inspection_lng IS NOT NULL AND p_inspection_lng NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'Inspection longitude is invalid.' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(btrim(COALESCE(p_diaspora_owner_email, '')), '') IS NOT NULL
     AND p_diaspora_owner_email !~* '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$' THEN
    RAISE EXCEPTION 'Diaspora owner email is invalid.' USING ERRCODE = '22023';
  END IF;
  IF p_photo_url IS NOT NULL AND p_photo_url <> ''
     AND p_photo_url !~ '^https?://[^/]+/storage/v1/object/public/vehicle-photos/owner-submissions/[0-9a-f-]{36}\.jpg$' THEN
    RAISE EXCEPTION 'Vehicle photo URL is invalid.' USING ERRCODE = '22023';
  END IF;

  SELECT (regexp_match(p_make_model_year, '([0-9]{4})'))[1]::integer INTO v_year;
  v_year := COALESCE(v_year, 2026);
  v_model := regexp_replace(btrim(p_make_model_year), '\s+[0-9]{4}\s*$', '');
  IF btrim(COALESCE(v_model, '')) = '' THEN v_model := btrim(p_make_model_year); END IF;

  INSERT INTO public.vehicles (
    lot_name, lot_location, dealer_name, dealer_phone, plate_number,
    car_model, car_year, plate_or_chassis, dealer_cash_price, dealer_net_weekly,
    finders_fee_ghs, weekly_commission_ghs, initial_deposit, transmission, status,
    photo_url, insurance_tracker_terms, vehicle_category, condition, specs_summary,
    contract_duration_months, owner_type, approval_status,
    owner_ghana_card, owner_home_address, digital_address, diaspora_country,
    overseas_home_address, local_caretaker_name, local_caretaker_phone,
    has_form_c, has_commercial_insurance, has_gps_tracker,
    inspection_lat, inspection_lng, google_maps_url,
    diaspora_owner_name, diaspora_owner_phone, diaspora_owner_email, diaspora_postal_code,
    driver_all_in_daily, driver_all_in_weekly, driver_all_in_monthly
  )
  VALUES (
    COALESCE(NULLIF(btrim(p_diaspora_owner_name), ''), btrim(COALESCE(p_dealer_name, ''))),
    btrim(COALESCE(p_lot_location, '')),
    COALESCE(NULLIF(btrim(p_diaspora_owner_name), ''), btrim(COALESCE(p_dealer_name, ''))),
    COALESCE(NULLIF(btrim(p_diaspora_owner_phone), ''), btrim(COALESCE(p_dealer_phone, ''))),
    btrim(COALESCE(p_plate_number, '')),
    v_model, v_year, btrim(COALESCE(p_plate_number, '')), 0, p_base_weekly_rate,
    0, 0, p_base_deposit, 'Automatic', 'Available',
    NULLIF(btrim(COALESCE(p_photo_url, '')), ''),
    btrim(COALESCE(p_insurance_gps_terms, '')), v_category, v_condition,
    btrim(COALESCE(p_specs_summary, '')), p_contract_months, v_owner_type, 'pending_review',
    btrim(COALESCE(p_owner_ghana_card, '')), btrim(COALESCE(p_owner_home_address, '')),
    upper(btrim(COALESCE(p_digital_address, ''))), btrim(COALESCE(p_diaspora_country, '')),
    btrim(COALESCE(p_overseas_home_address, '')), btrim(COALESCE(p_local_caretaker_name, '')),
    btrim(COALESCE(p_local_caretaker_phone, '')), COALESCE(p_has_form_c, false),
    COALESCE(p_has_commercial_insurance, false), COALESCE(p_has_gps_tracker, false),
    p_inspection_lat, p_inspection_lng, btrim(COALESCE(p_google_maps_url, '')),
    btrim(COALESCE(p_diaspora_owner_name, '')), btrim(COALESCE(p_diaspora_owner_phone, '')),
    lower(btrim(COALESCE(p_diaspora_owner_email, ''))), btrim(COALESCE(p_diaspora_postal_code, '')),
    ROUND(p_base_weekly_rate / 6, 2), p_base_weekly_rate,
    ROUND(p_base_weekly_rate * 4.33, 2)
  )
  RETURNING id INTO v_id;

  INSERT INTO private.owner_submission_attempts (phone_key, failed_attempts)
  VALUES (v_phone_key, 1)
  ON CONFLICT (phone_key) DO UPDATE
  SET failed_attempts = CASE
        WHEN private.owner_submission_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
        ELSE private.owner_submission_attempts.failed_attempts + 1
      END,
      window_started_at = CASE
        WHEN private.owner_submission_attempts.window_started_at <= now() - interval '15 minutes' THEN now()
        ELSE private.owner_submission_attempts.window_started_at
      END,
      locked_until = CASE
        WHEN (
          CASE
            WHEN private.owner_submission_attempts.window_started_at <= now() - interval '15 minutes' THEN 1
            ELSE private.owner_submission_attempts.failed_attempts + 1
          END
        ) >= 10 THEN now() + interval '15 minutes'
        ELSE NULL
      END;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_owner_vehicle(
  text, text, text, text, text, text, text, text, numeric, numeric, integer, text,
  text, text, text, text, text, text, text, text, boolean, boolean, boolean,
  double precision, double precision, text, text, text, text, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_owner_vehicle(
  text, text, text, text, text, text, text, text, numeric, numeric, integer, text,
  text, text, text, text, text, text, text, text, boolean, boolean, boolean,
  double precision, double precision, text, text, text, text, text, text
) TO anon, authenticated;
