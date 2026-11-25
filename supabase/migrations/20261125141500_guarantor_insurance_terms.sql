ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS guarantor_1_name text,
  ADD COLUMN IF NOT EXISTS guarantor_1_phone text,
  ADD COLUMN IF NOT EXISTS guarantor_1_relationship text,
  ADD COLUMN IF NOT EXISTS guarantor_1_occupation text,
  ADD COLUMN IF NOT EXISTS guarantor_2_name text,
  ADD COLUMN IF NOT EXISTS guarantor_2_phone text,
  ADD COLUMN IF NOT EXISTS guarantor_2_relationship text,
  ADD COLUMN IF NOT EXISTS guarantor_2_occupation text;

ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS insurance_tracker_terms text;

REVOKE SELECT (
  guarantor_1_name,
  guarantor_1_phone,
  guarantor_1_relationship,
  guarantor_1_occupation,
  guarantor_2_name,
  guarantor_2_phone,
  guarantor_2_relationship,
  guarantor_2_occupation
) ON TABLE public.drivers FROM PUBLIC, anon;

GRANT SELECT (
  guarantor_1_name,
  guarantor_1_phone,
  guarantor_1_relationship,
  guarantor_1_occupation,
  guarantor_2_name,
  guarantor_2_phone,
  guarantor_2_relationship,
  guarantor_2_occupation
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
  insurance_tracker_terms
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
    portal_pin,
    guarantor_1_name,
    guarantor_1_phone,
    guarantor_1_relationship,
    guarantor_1_occupation,
    guarantor_2_name,
    guarantor_2_phone,
    guarantor_2_relationship,
    guarantor_2_occupation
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
    v_pin,
    NULLIF(btrim(p_application->>'guarantor_1_name'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_phone'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_relationship'), ''),
    NULLIF(btrim(p_application->>'guarantor_1_occupation'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_name'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_phone'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_relationship'), ''),
    NULLIF(btrim(p_application->>'guarantor_2_occupation'), '')
  )
  RETURNING id INTO v_driver_id;

  RETURN jsonb_build_object('id', v_driver_id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_driver_application(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_driver_application(jsonb) TO anon, authenticated;
