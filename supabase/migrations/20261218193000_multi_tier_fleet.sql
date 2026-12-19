ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS vehicle_category text NOT NULL DEFAULT 'Compact Car',
  ADD COLUMN IF NOT EXISTS condition text NOT NULL DEFAULT 'Slightly Used',
  ADD COLUMN IF NOT EXISTS specs_summary text;

ALTER TABLE public.vehicles
  DROP CONSTRAINT IF EXISTS vehicles_vehicle_category_check,
  DROP CONSTRAINT IF EXISTS vehicles_condition_check;

ALTER TABLE public.vehicles
  ADD CONSTRAINT vehicles_vehicle_category_check
    CHECK (vehicle_category IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike')),
  ADD CONSTRAINT vehicles_condition_check
    CHECK (condition IN ('Brand New', 'Slightly Used'));

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS vehicle_category text DEFAULT 'Compact Car',
  ADD COLUMN IF NOT EXISTS vehicle_condition text DEFAULT 'Slightly Used',
  ADD COLUMN IF NOT EXISTS ev_charging_ready boolean DEFAULT false;

ALTER TABLE public.drivers
  DROP CONSTRAINT IF EXISTS drivers_vehicle_category_check,
  DROP CONSTRAINT IF EXISTS drivers_vehicle_condition_check;

ALTER TABLE public.drivers
  ADD CONSTRAINT drivers_vehicle_category_check
    CHECK (vehicle_category IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike')),
  ADD CONSTRAINT drivers_vehicle_condition_check
    CHECK (vehicle_condition IN ('Brand New', 'Slightly Used'));

REVOKE SELECT (
  vehicle_category,
  vehicle_condition,
  ev_charging_ready
) ON TABLE public.drivers FROM PUBLIC, anon;
GRANT SELECT (
  vehicle_category,
  vehicle_condition,
  ev_charging_ready
) ON TABLE public.drivers TO authenticated;
REVOKE UPDATE (
  vehicle_category,
  vehicle_condition,
  ev_charging_ready
) ON TABLE public.drivers FROM PUBLIC, anon;
GRANT UPDATE (
  vehicle_category,
  vehicle_condition,
  ev_charging_ready
) ON TABLE public.drivers TO authenticated;

CREATE OR REPLACE VIEW public.available_vehicles
WITH (security_barrier = true)
AS
SELECT
  id,
  car_model,
  car_year,
  transmission,
  initial_deposit,
  driver_all_in_daily AS driver_daily_rate,
  driver_all_in_weekly AS driver_weekly_rate,
  driver_all_in_monthly AS driver_monthly_rate,
  contract_duration_months,
  status,
  photo_url,
  insurance_tracker_terms,
  vehicle_category,
  condition,
  specs_summary
FROM public.vehicles
WHERE status = 'Available';

REVOKE ALL PRIVILEGES ON TABLE public.available_vehicles FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.available_vehicles TO anon, authenticated;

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
  v_category text;
  v_condition text;
  v_ev_ready boolean;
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
  v_category := COALESCE(NULLIF(btrim(p_application->>'vehicle_category'), ''), 'Compact Car');
  v_condition := COALESCE(NULLIF(btrim(p_application->>'vehicle_condition'), ''), 'Slightly Used');
  v_ev_ready := LOWER(COALESCE(NULLIF(p_application->>'ev_charging_ready', ''), 'false')) IN ('true', '1', 'yes');

  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike') THEN
    RAISE EXCEPTION 'Invalid vehicle category.' USING ERRCODE = '22023';
  END IF;
  IF v_condition NOT IN ('Brand New', 'Slightly Used') THEN
    RAISE EXCEPTION 'Invalid vehicle condition.' USING ERRCODE = '22023';
  END IF;

  IF v_phone IS NULL OR v_card IS NULL OR v_full_name IS NULL
     OR v_card_photo IS NULL OR v_pin IS NULL OR v_pin !~ '^[0-9]{4}$'
     OR NULLIF(btrim(p_application->>'guarantor_1_name'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_phone'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_relationship'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_1_occupation'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_name'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_phone'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_relationship'), '') IS NULL
     OR NULLIF(btrim(p_application->>'guarantor_2_occupation'), '') IS NULL THEN
    RAISE EXCEPTION 'Required application or guarantor details are missing or invalid.' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects AS o
    WHERE o.bucket_id = 'ghana-card-photos' AND o.name = v_card_photo
  ) THEN
    RAISE EXCEPTION 'The Ghana Card photo could not be found.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('driver-phone:' || v_phone, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('driver-card:' || v_card, 0));

  IF EXISTS (
    SELECT 1 FROM public.drivers AS d
    WHERE private.normalize_ghana_phone(d.phone_number) = v_phone
       OR private.normalize_ghana_card(d.ghana_card_number) = v_card
  ) THEN
    RAISE EXCEPTION 'APPLICATION_ALREADY_EXISTS' USING ERRCODE = '23505';
  END IF;

  IF v_vehicle_id IS NOT NULL THEN
    SELECT v.* INTO v_vehicle
    FROM public.vehicles AS v
    WHERE v.id::text = v_vehicle_id AND v.status = 'Available'
    LIMIT 1;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The selected vehicle is no longer available. Choose another vehicle.' USING ERRCODE = '22023';
    END IF;
    v_category := v_vehicle.vehicle_category;
    v_condition := v_vehicle.condition;
    v_preferred_vehicle := concat_ws(' ', v_vehicle.car_year::text, v_vehicle.car_model, '—', COALESCE(v_vehicle.transmission, 'Automatic'));
  ELSE
    v_preferred_vehicle := NULLIF(btrim(p_application->>'preferred_vehicle'), '');
    IF v_preferred_vehicle IS NULL THEN
      v_preferred_vehicle := 'Any Available Compact Vehicle';
    END IF;
  END IF;

  INSERT INTO public.drivers (
    full_name, phone_number, ghana_card_number, area_of_residence, license_class,
    years_experience, app_rating, preferred_car, payment_preference, deposit_ready,
    ghana_card_photo, has_two_guarantors, vetting_status, selected_vehicle_id,
    preferred_vehicle, portal_pin,
    guarantor_1_name, guarantor_1_phone, guarantor_1_relationship, guarantor_1_occupation,
    guarantor_2_name, guarantor_2_phone, guarantor_2_relationship, guarantor_2_occupation,
    vehicle_category, vehicle_condition, ev_charging_ready
  )
  VALUES (
    v_full_name, btrim(p_application->>'phone_number'),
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

REVOKE ALL ON FUNCTION public.submit_driver_application(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_driver_application(jsonb) TO anon, authenticated;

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
    'vehicle_category', v_driver.vehicle_category,
    'vehicle_condition', v_driver.vehicle_condition,
    'ev_charging_ready', v_driver.ev_charging_ready,
    'vehicle_terms', v_vehicle_terms
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_driver_portal_profile(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_driver_portal_profile(text, text) TO anon, authenticated;
