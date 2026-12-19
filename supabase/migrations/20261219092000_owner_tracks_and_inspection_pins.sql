ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS owner_ghana_card text,
  ADD COLUMN IF NOT EXISTS plate_number text,
  ADD COLUMN IF NOT EXISTS owner_home_address text,
  ADD COLUMN IF NOT EXISTS digital_address text,
  ADD COLUMN IF NOT EXISTS diaspora_country text,
  ADD COLUMN IF NOT EXISTS overseas_home_address text,
  ADD COLUMN IF NOT EXISTS local_caretaker_name text,
  ADD COLUMN IF NOT EXISTS local_caretaker_phone text,
  ADD COLUMN IF NOT EXISTS has_form_c boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS has_commercial_insurance boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS has_gps_tracker boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS inspection_lat double precision,
  ADD COLUMN IF NOT EXISTS inspection_lng double precision,
  ADD COLUMN IF NOT EXISTS google_maps_url text;

ALTER TABLE public.vehicles
  DROP CONSTRAINT IF EXISTS vehicles_owner_type_check;

UPDATE public.vehicles
SET owner_type = CASE
  WHEN owner_type = 'Private Car Owner' THEN 'Private Car Owner (Ghana)'
  WHEN owner_type = 'Private Motorbike Owner' THEN 'Private Motorbike Owner (Ghana)'
  WHEN owner_type = 'Commercial Dealership' THEN 'Commercial Dealership / Lot'
  ELSE 'Commercial Dealership / Lot'
END
WHERE owner_type IS NOT NULL;

ALTER TABLE public.vehicles
  ADD CONSTRAINT vehicles_owner_type_check
    CHECK (owner_type IN (
      'Private Car Owner (Ghana)',
      'Private Motorbike Owner (Ghana)',
      'Diaspora / Overseas Vehicle Owner',
      'Commercial Dealership / Lot'
    ));

ALTER TABLE public.vehicles
  ALTER COLUMN owner_type SET DEFAULT 'Commercial Dealership / Lot';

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
  specs_summary,
  approval_status,
  CASE
    WHEN owner_type = 'Private Car Owner (Ghana)' THEN 'Private Car Owner'
    WHEN owner_type = 'Private Motorbike Owner (Ghana)' THEN 'Private Motorbike Owner'
    WHEN owner_type = 'Diaspora / Overseas Vehicle Owner' THEN 'Diaspora / Overseas Vehicle Owner'
    ELSE 'Commercial Dealership'
  END AS owner_type
FROM public.vehicles
WHERE lower(status) = 'available'
  AND lower(approval_status) = 'approved';

REVOKE ALL PRIVILEGES ON TABLE public.available_vehicles FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.available_vehicles TO anon, authenticated;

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
  p_google_maps_url text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, storage, pg_temp
AS $$
DECLARE
  v_id text;
  v_year integer;
  v_model text;
  v_owner_type text;
  v_category text;
  v_condition text;
BEGIN
  v_owner_type := btrim(COALESCE(p_owner_type, ''));
  v_category := btrim(COALESCE(p_vehicle_category, ''));
  v_condition := btrim(COALESCE(p_condition, ''));

  IF v_owner_type NOT IN (
    'Private Car Owner (Ghana)',
    'Private Motorbike Owner (Ghana)',
    'Diaspora / Overseas Vehicle Owner',
    'Commercial Dealership / Lot'
  ) THEN
    RAISE EXCEPTION 'Invalid owner type';
  END IF;
  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike') THEN
    RAISE EXCEPTION 'Invalid vehicle category';
  END IF;
  IF v_condition NOT IN ('Brand New', 'Slightly Used') THEN
    RAISE EXCEPTION 'Invalid vehicle condition';
  END IF;
  IF btrim(COALESCE(p_dealer_name, '')) = '' THEN
    RAISE EXCEPTION 'Owner or dealer name is required';
  END IF;
  IF btrim(COALESCE(p_make_model_year, '')) = '' THEN
    RAISE EXCEPTION 'Make, model and year are required';
  END IF;

  v_year := NULL;
  SELECT (regexp_match(p_make_model_year, '([0-9]{4})'))[1]::integer INTO v_year;
  v_year := COALESCE(v_year, 2026);
  v_model := regexp_replace(btrim(p_make_model_year), '\s+[0-9]{4}\s*$', '');
  IF btrim(COALESCE(v_model, '')) = '' THEN
    v_model := btrim(p_make_model_year);
  END IF;

  INSERT INTO public.vehicles (
    lot_name, lot_location, dealer_name, dealer_phone, plate_number,
    car_model, car_year, plate_or_chassis, dealer_cash_price, dealer_net_weekly,
    finders_fee_ghs, weekly_commission_ghs, initial_deposit, transmission, status,
    insurance_tracker_terms, vehicle_category, condition, specs_summary,
    contract_duration_months, owner_type, approval_status,
    owner_ghana_card, owner_home_address, digital_address, diaspora_country,
    overseas_home_address, local_caretaker_name, local_caretaker_phone,
    has_form_c, has_commercial_insurance, has_gps_tracker,
    inspection_lat, inspection_lng, google_maps_url,
    driver_all_in_daily, driver_all_in_weekly, driver_all_in_monthly
  )
  VALUES (
    btrim(p_dealer_name), btrim(COALESCE(p_lot_location, '')),
    btrim(p_dealer_name), btrim(COALESCE(p_dealer_phone, '')), btrim(COALESCE(p_plate_number, '')),
    v_model, v_year, btrim(COALESCE(p_plate_number, '')), 0, p_base_weekly_rate,
    0, 0, p_base_deposit, 'Automatic', 'Available',
    btrim(COALESCE(p_insurance_gps_terms, '')), v_category, v_condition,
    btrim(COALESCE(p_specs_summary, '')), p_contract_months, v_owner_type,
    'pending_review',
    btrim(COALESCE(p_owner_ghana_card, '')), btrim(COALESCE(p_owner_home_address, '')),
    upper(btrim(COALESCE(p_digital_address, ''))), btrim(COALESCE(p_diaspora_country, '')),
    btrim(COALESCE(p_overseas_home_address, '')), btrim(COALESCE(p_local_caretaker_name, '')),
    btrim(COALESCE(p_local_caretaker_phone, '')), COALESCE(p_has_form_c, false),
    COALESCE(p_has_commercial_insurance, false), COALESCE(p_has_gps_tracker, false),
    p_inspection_lat, p_inspection_lng, btrim(COALESCE(p_google_maps_url, '')),
    ROUND(COALESCE(p_base_weekly_rate, 0) / 6, 2), p_base_weekly_rate,
    ROUND(COALESCE(p_base_weekly_rate, 0) * 4.33, 2)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_owner_vehicle(
  text, text, text, text, text, text, text, text, numeric, numeric, integer, text,
  text, text, text, text, text, text, text, text, boolean, boolean, boolean,
  double precision, double precision, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_owner_vehicle(
  text, text, text, text, text, text, text, text, numeric, numeric, integer, text,
  text, text, text, text, text, text, text, text, boolean, boolean, boolean,
  double precision, double precision, text
) TO anon, authenticated;
