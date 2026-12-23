CREATE EXTENSION IF NOT EXISTS pg_net;

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS portal_avatar_key text,
  ADD COLUMN IF NOT EXISTS guarantor_1_ghana_card text,
  ADD COLUMN IF NOT EXISTS guarantor_1_residential_area text,
  ADD COLUMN IF NOT EXISTS guarantor_2_ghana_card text,
  ADD COLUMN IF NOT EXISTS guarantor_2_residential_area text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'drivers_gender_check'
      AND conrelid = 'public.drivers'::regclass
  ) THEN
    ALTER TABLE public.drivers
      ADD CONSTRAINT drivers_gender_check CHECK (gender IS NULL OR gender IN ('Male', 'Female'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'drivers_portal_avatar_key_check'
      AND conrelid = 'public.drivers'::regclass
  ) THEN
    ALTER TABLE public.drivers
      ADD CONSTRAINT drivers_portal_avatar_key_check CHECK (
        portal_avatar_key IS NULL OR portal_avatar_key IN (
          'male-1', 'male-2', 'male-3', 'female-1', 'female-2', 'female-3'
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.validate_ghana_mobile(p_phone text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, private
AS $$
DECLARE
  v_normalized text;
  v_local text;
  v_subscriber text;
BEGIN
  v_normalized := private.normalize_ghana_phone(p_phone);
  IF v_normalized IS NULL THEN
    RETURN NULL;
  END IF;

  v_local := '0' || substr(v_normalized, 4);
  IF left(v_local, 3) NOT IN (
    '024', '025', '053', '054', '055', '059',
    '020', '050',
    '026', '027', '056', '057'
  ) THEN
    RETURN NULL;
  END IF;

  v_subscriber := substr(v_local, 4);
  IF length(v_subscriber) = 7
     AND v_subscriber = repeat(left(v_subscriber, 1), 7) THEN
    RETURN NULL;
  END IF;

  RETURN v_normalized;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_ghana_mobile(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.is_disposable_email(p_email text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog
AS $$
  SELECT lower(split_part(COALESCE(p_email, ''), '@', 2)) IN (
    'ddd.com',
    'test.com',
    'example.com',
    'mailinator.com',
    'tempmail.com',
    'yopmail.com',
    '10minutemail.com'
  );
$$;
REVOKE ALL ON FUNCTION private.is_disposable_email(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_fleet_rates()
RETURNS TABLE(vehicle_category text, minimum_weekly_rate numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT vehicle.vehicle_category, MIN(vehicle.driver_all_in_weekly)
  FROM public.vehicles AS vehicle
  WHERE vehicle.status = 'Available'
    AND vehicle.approval_status = 'approved'
    AND vehicle.vehicle_category IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike')
    AND vehicle.driver_all_in_weekly > 0
  GROUP BY vehicle.vehicle_category;
$$;
REVOKE ALL ON FUNCTION public.get_public_fleet_rates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_fleet_rates() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_driver_application(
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
  v_gender text;
  v_card_photo text;
  v_vehicle_id text;
  v_preferred_vehicle text;
  v_pin text;
  v_email text;
  v_email_domain text;
  v_license_class text;
  v_auth_user_id uuid := auth.uid();
  v_auth_email text := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
  v_vehicle public.vehicles%ROWTYPE;
  v_driver_id public.drivers.id%TYPE;
  v_category text;
  v_condition text;
  v_ev_ready boolean;
  v_guarantor_1_phone text;
  v_guarantor_2_phone text;
  v_guarantor_1_card text;
  v_guarantor_2_card text;
BEGIN
  IF jsonb_typeof(p_application) <> 'object' THEN
    RAISE EXCEPTION 'Application details are invalid.' USING ERRCODE = '22023';
  END IF;
  IF p_auth_user_id IS NOT NULL AND p_auth_user_id IS DISTINCT FROM v_auth_user_id THEN
    RAISE EXCEPTION 'The authenticated account does not match the application.' USING ERRCODE = '28000';
  END IF;

  v_phone := private.validate_ghana_mobile(p_application->>'phone_number');
  v_card := private.normalize_ghana_card(p_application->>'ghana_card_number');
  v_full_name := NULLIF(btrim(p_application->>'full_name'), '');
  v_gender := NULLIF(btrim(p_application->>'gender'), '');
  v_card_photo := NULLIF(btrim(p_application->>'ghana_card_photo'), '');
  v_pin := p_application->>'portal_pin';
  v_vehicle_id := NULLIF(p_application->>'selected_vehicle_id', '');
  v_email := NULLIF(lower(btrim(COALESCE(p_email, p_application->>'email', ''))), '');
  v_email_domain := split_part(COALESCE(v_email, ''), '@', 2);
  v_license_class := NULLIF(btrim(p_application->>'license_class'), '');
  v_category := COALESCE(NULLIF(btrim(p_application->>'vehicle_category'), ''), 'Compact Car');
  v_condition := COALESCE(NULLIF(btrim(p_application->>'vehicle_condition'), ''), 'Slightly Used');
  v_ev_ready := lower(COALESCE(NULLIF(p_application->>'ev_charging_ready', ''), 'false')) IN ('true', '1', 'yes');
  v_guarantor_1_phone := private.validate_ghana_mobile(p_application->>'guarantor_1_phone');
  v_guarantor_2_phone := private.validate_ghana_mobile(p_application->>'guarantor_2_phone');
  v_guarantor_1_card := private.normalize_ghana_card(p_application->>'guarantor_1_ghana_card');
  v_guarantor_2_card := private.normalize_ghana_card(p_application->>'guarantor_2_ghana_card');

  IF v_auth_user_id IS NOT NULL AND v_auth_email IS NOT NULL AND v_email IS DISTINCT FROM v_auth_email THEN
    RAISE EXCEPTION 'The application email must match the signed-in account.' USING ERRCODE = '28000';
  END IF;
  IF v_auth_user_id IS NOT NULL THEN
    v_email := COALESCE(v_auth_email, v_email);
    v_email_domain := split_part(COALESCE(v_email, ''), '@', 2);
  END IF;
  IF v_phone IS NULL OR v_card IS NULL OR v_full_name IS NULL
     OR v_gender IS NULL OR v_gender NOT IN ('Male', 'Female')
     OR v_card_photo IS NULL OR v_pin IS NULL OR v_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Required application details are missing or invalid.' USING ERRCODE = '22023';
  END IF;
  IF v_email IS NULL OR (
       v_email !~* '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$'
       OR private.is_disposable_email(v_email)
     ) THEN
    RAISE EXCEPTION 'Email address is invalid or from a blocked disposable domain.' USING ERRCODE = '22023';
  END IF;
  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike')
     OR v_condition NOT IN ('Brand New', 'Slightly Used') THEN
    RAISE EXCEPTION 'Vehicle preferences are invalid.' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(btrim(p_application->>'guarantor_1_name'), '') IS NULL
     OR v_guarantor_1_phone IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_relationship'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_occupation'), '') IS NULL
     OR v_guarantor_1_card IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_residential_area'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_name'), '') IS NULL
     OR v_guarantor_2_phone IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_relationship'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_occupation'), '') IS NULL
     OR v_guarantor_2_card IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_residential_area'), '') IS NULL THEN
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

  IF (v_category = 'Motorbike' AND v_license_class <> 'Class A')
     OR (v_category IN ('Compact Car', 'Electric Vehicle (EV)')
         AND v_license_class NOT IN ('Class B', 'Class C', 'Class D', 'Class E', 'Class F')) THEN
    RAISE EXCEPTION 'The DVLA license class does not match the selected vehicle track.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.drivers (
    full_name, phone_number, email, auth_user_id, gender, ghana_card_number, area_of_residence,
    license_class, years_experience, app_rating, preferred_car, payment_preference,
    deposit_ready, ghana_card_photo, has_two_guarantors, vetting_status,
    selected_vehicle_id, preferred_vehicle, portal_pin,
    guarantor_1_name, guarantor_1_phone, guarantor_1_relationship, guarantor_1_occupation,
    guarantor_1_ghana_card, guarantor_1_residential_area,
    guarantor_2_name, guarantor_2_phone, guarantor_2_relationship, guarantor_2_occupation,
    guarantor_2_ghana_card, guarantor_2_residential_area,
    vehicle_category, vehicle_condition, ev_charging_ready
  )
  VALUES (
    v_full_name, btrim(p_application->>'phone_number'), v_email, v_auth_user_id, v_gender,
    'GHA-' || substr(v_card, 4, 9) || '-' || right(v_card, 1),
    NULLIF(btrim(p_application->>'area_of_residence'), ''),
    v_license_class,
    NULLIF(p_application->>'years_experience', '')::integer,
    NULLIF(p_application->>'app_rating', '')::numeric,
    v_preferred_vehicle,
    NULLIF(btrim(p_application->>'payment_preference'), ''),
    NULLIF(btrim(p_application->>'deposit_ready'), ''),
    v_card_photo, true, 'Pending', v_vehicle_id, v_preferred_vehicle, v_pin,
    NULLIF(btrim(p_application->>'guarantor_1_name'), ''),
    v_guarantor_1_phone,
    NULLIF(btrim(p_application->>'guarantor_1_relationship'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_occupation'), ''),
    'GHA-' || substr(v_guarantor_1_card, 4, 9) || '-' || right(v_guarantor_1_card, 1),
    NULLIF(btrim(p_application->>'guarantor_1_residential_area'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_name'), ''),
    v_guarantor_2_phone,
    NULLIF(btrim(p_application->>'guarantor_2_relationship'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_occupation'), ''),
    'GHA-' || substr(v_guarantor_2_card, 4, 9) || '-' || right(v_guarantor_2_card, 1),
    NULLIF(btrim(p_application->>'guarantor_2_residential_area'), ''),
    v_category, v_condition, v_ev_ready
  )
  RETURNING id INTO v_driver_id;

  RETURN jsonb_build_object('id', v_driver_id::text);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_driver_application(jsonb, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_driver_application(jsonb, text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_driver_portal_avatar_preferences(
  p_identifier text DEFAULT NULL,
  p_pin text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, private, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_user_id uuid := auth.uid();
  v_email text := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
BEGIN
  IF v_user_id IS NOT NULL THEN
    SELECT d.* INTO v_driver
    FROM public.drivers AS d
    WHERE d.auth_user_id = v_user_id
       OR (d.auth_user_id IS NULL AND v_email IS NOT NULL AND lower(d.email) = v_email)
    ORDER BY CASE WHEN d.auth_user_id = v_user_id THEN 0 ELSE 1 END,
             d.created_at DESC NULLS LAST
    LIMIT 1;
  ELSE
    v_driver := private.authenticate_driver_portal_identifier(p_identifier, p_pin);
  END IF;

  IF v_driver.id IS NULL THEN
    RAISE EXCEPTION 'Driver profile could not be authenticated.' USING ERRCODE = '28000';
  END IF;
  RETURN jsonb_build_object(
    'gender', v_driver.gender,
    'portal_avatar_key', v_driver.portal_avatar_key
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_driver_portal_avatar_preferences(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_avatar_preferences(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_driver_portal_avatar(
  p_identifier text,
  p_pin text,
  p_avatar_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, private, pg_temp
AS $$
DECLARE
  v_driver public.drivers%ROWTYPE;
  v_user_id uuid := auth.uid();
  v_email text := NULLIF(lower(btrim(COALESCE(auth.jwt()->>'email', ''))), '');
  v_allowed boolean;
BEGIN
  IF v_user_id IS NOT NULL THEN
    SELECT d.* INTO v_driver
    FROM public.drivers AS d
    WHERE d.auth_user_id = v_user_id
       OR (d.auth_user_id IS NULL AND v_email IS NOT NULL AND lower(d.email) = v_email)
    ORDER BY CASE WHEN d.auth_user_id = v_user_id THEN 0 ELSE 1 END,
             d.created_at DESC NULLS LAST
    LIMIT 1;
  ELSE
    v_driver := private.authenticate_driver_portal_identifier(p_identifier, p_pin);
  END IF;
  IF v_driver.id IS NULL THEN
    RAISE EXCEPTION 'Driver profile could not be authenticated.' USING ERRCODE = '28000';
  END IF;

  v_allowed := (v_driver.gender = 'Male' AND p_avatar_key IN ('male-1', 'male-2', 'male-3'))
    OR (v_driver.gender = 'Female' AND p_avatar_key IN ('female-1', 'female-2', 'female-3'));
  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Choose an avatar that matches the verified driver profile.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.drivers
  SET portal_avatar_key = p_avatar_key
  WHERE id = v_driver.id;
  RETURN jsonb_build_object('gender', v_driver.gender, 'portal_avatar_key', p_avatar_key);
END;
$$;
REVOKE ALL ON FUNCTION public.set_driver_portal_avatar(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_driver_portal_avatar(text, text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.validate_diaspora_owner_phone()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.owner_type = 'Diaspora / Overseas Vehicle Owner'
     AND COALESCE(NEW.diaspora_owner_phone, '') !~ '^\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'Diaspora owner phone must use strict E.164 format, for example +447700900077.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_diaspora_owner_phone() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS validate_diaspora_owner_phone_before_write ON public.vehicles;
CREATE TRIGGER validate_diaspora_owner_phone_before_write
  BEFORE INSERT OR UPDATE OF owner_type, diaspora_owner_phone ON public.vehicles
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_diaspora_owner_phone();

CREATE OR REPLACE FUNCTION private.queue_admin_signup_alert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, vault, net, pg_temp
AS $$
DECLARE
  v_supabase_url text := NULLIF(current_setting('app.settings.supabase_url', true), '');
  v_webhook_secret text;
BEGIN
  SELECT secret.decrypted_secret INTO v_webhook_secret
  FROM vault.decrypted_secrets AS secret
  WHERE secret.name = 'notify_admin_webhook_secret'
  LIMIT 1;
  IF v_supabase_url IS NULL THEN
    SELECT secret.decrypted_secret INTO v_supabase_url
    FROM vault.decrypted_secrets AS secret
    WHERE secret.name = 'supabase_url'
    LIMIT 1;
  END IF;

  IF v_supabase_url IS NULL OR v_webhook_secret IS NULL THEN
    RAISE WARNING 'notify-admin-signup skipped: configure Vault secrets supabase_url and notify_admin_webhook_secret.';
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_supabase_url, '/') || '/functions/v1/notify-admin-signup',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-webhook-secret', v_webhook_secret
    ),
    body := jsonb_build_object(
      'type', TG_OP,
      'schema', TG_TABLE_SCHEMA,
      'table', TG_TABLE_NAME,
      'record', to_jsonb(NEW)
    )
  );
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.queue_admin_signup_alert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_admin_new_driver ON public.drivers;
CREATE TRIGGER notify_admin_new_driver
  AFTER INSERT ON public.drivers
  FOR EACH ROW
  EXECUTE FUNCTION private.queue_admin_signup_alert();

DROP TRIGGER IF EXISTS notify_admin_new_vehicle ON public.vehicles;
CREATE TRIGGER notify_admin_new_vehicle
  AFTER INSERT ON public.vehicles
  FOR EACH ROW
  EXECUTE FUNCTION private.queue_admin_signup_alert();

DROP TRIGGER IF EXISTS notify_admin_sos_insert ON public.sos_alerts;
CREATE TRIGGER notify_admin_sos_insert
  AFTER INSERT ON public.sos_alerts
  FOR EACH ROW
  EXECUTE FUNCTION private.queue_admin_signup_alert();

DROP TRIGGER IF EXISTS notify_admin_sos_location_update ON public.sos_alerts;
CREATE TRIGGER notify_admin_sos_location_update
  AFTER UPDATE OF latitude, longitude, google_maps_url ON public.sos_alerts
  FOR EACH ROW
  WHEN (
    OLD.latitude IS DISTINCT FROM NEW.latitude
    OR OLD.longitude IS DISTINCT FROM NEW.longitude
    OR OLD.google_maps_url IS DISTINCT FROM NEW.google_maps_url
  )
  EXECUTE FUNCTION private.queue_admin_signup_alert();
