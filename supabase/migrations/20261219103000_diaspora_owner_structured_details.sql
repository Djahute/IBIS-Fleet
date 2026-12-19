ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS diaspora_owner_name text,
  ADD COLUMN IF NOT EXISTS diaspora_owner_phone text,
  ADD COLUMN IF NOT EXISTS diaspora_owner_email text,
  ADD COLUMN IF NOT EXISTS diaspora_postal_code text;

REVOKE ALL PRIVILEGES ON TABLE public.vehicles FROM PUBLIC, anon;
REVOKE SELECT (
  owner_ghana_card,
  owner_home_address,
  overseas_home_address,
  local_caretaker_name,
  local_caretaker_phone,
  diaspora_owner_name,
  diaspora_owner_phone,
  diaspora_owner_email,
  diaspora_postal_code
) ON TABLE public.vehicles FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.vehicles TO authenticated;

DROP FUNCTION IF EXISTS public.submit_owner_vehicle(
  text, text, text, text, text, text, text, text, numeric, numeric, integer, text,
  text, text, text, text, text, text, text, text, boolean, boolean, boolean,
  double precision, double precision, text
);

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
  p_diaspora_postal_code text DEFAULT NULL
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

  IF v_owner_type NOT IN ('Private Car Owner (Ghana)', 'Private Motorbike Owner (Ghana)', 'Diaspora / Overseas Vehicle Owner', 'Commercial Dealership / Lot') THEN
    RAISE EXCEPTION 'Invalid owner type';
  END IF;
  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike') THEN
    RAISE EXCEPTION 'Invalid vehicle category';
  END IF;
  IF v_condition NOT IN ('Brand New', 'Slightly Used') THEN
    RAISE EXCEPTION 'Invalid vehicle condition';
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
    diaspora_owner_name, diaspora_owner_phone, diaspora_owner_email, diaspora_postal_code,
    driver_all_in_daily, driver_all_in_weekly, driver_all_in_monthly
  )
  VALUES (
    btrim(p_dealer_name), btrim(COALESCE(p_lot_location, '')),
    btrim(COALESCE(p_diaspora_owner_name, p_dealer_name)), btrim(COALESCE(p_diaspora_owner_phone, p_dealer_phone)), btrim(COALESCE(p_plate_number, '')),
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
    btrim(COALESCE(p_diaspora_owner_name, '')), btrim(COALESCE(p_diaspora_owner_phone, '')),
    lower(btrim(COALESCE(p_diaspora_owner_email, ''))), btrim(COALESCE(p_diaspora_postal_code, '')),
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
  double precision, double precision, text,
  text, text, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_owner_vehicle(
  text, text, text, text, text, text, text, text, numeric, numeric, integer, text,
  text, text, text, text, text, text, text, text, boolean, boolean, boolean,
  double precision, double precision, text,
  text, text, text, text
) TO anon, authenticated;
