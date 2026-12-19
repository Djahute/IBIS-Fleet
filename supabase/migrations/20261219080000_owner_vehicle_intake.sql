ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS owner_type text NOT NULL DEFAULT 'Commercial Dealership',
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS dealer_name text;

ALTER TABLE public.vehicles
  DROP CONSTRAINT IF EXISTS vehicles_owner_type_check,
  DROP CONSTRAINT IF EXISTS vehicles_approval_status_check;

ALTER TABLE public.vehicles
  ADD CONSTRAINT vehicles_owner_type_check
    CHECK (owner_type IN ('Private Car Owner', 'Private Motorbike Owner', 'Commercial Dealership')),
  ADD CONSTRAINT vehicles_approval_status_check
    CHECK (approval_status IN ('pending_review', 'approved'));

UPDATE public.vehicles
SET owner_type = 'Commercial Dealership'
WHERE owner_type IS NULL;

UPDATE public.vehicles
SET approval_status = 'approved'
WHERE approval_status IS NULL;

ALTER TABLE public.vehicles
  ALTER COLUMN owner_type SET DEFAULT 'Commercial Dealership',
  ALTER COLUMN owner_type SET NOT NULL,
  ALTER COLUMN approval_status SET DEFAULT 'approved',
  ALTER COLUMN approval_status SET NOT NULL;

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
  owner_type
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
  p_insurance_gps_terms text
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

  IF v_owner_type NOT IN ('Private Car Owner', 'Private Motorbike Owner', 'Commercial Dealership') THEN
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
  IF btrim(COALESCE(p_dealer_phone, '')) = '' THEN
    RAISE EXCEPTION 'Owner or dealer phone is required';
  END IF;
  IF btrim(COALESCE(p_make_model_year, '')) = '' THEN
    RAISE EXCEPTION 'Make, model and year are required';
  END IF;
  IF COALESCE(p_base_deposit, 0) < 0 OR COALESCE(p_base_weekly_rate, 0) < 0 THEN
    RAISE EXCEPTION 'Rates must not be negative';
  END IF;
  IF COALESCE(p_contract_months, 0) < 1 THEN
    RAISE EXCEPTION 'Contract duration must be at least 1 month';
  END IF;

  v_year := NULL;
  SELECT (regexp_match(p_make_model_year, '([0-9]{4})'))[1]::integer INTO v_year;
  v_year := COALESCE(v_year, 2026);
  v_model := regexp_replace(btrim(p_make_model_year), '\s+[0-9]{4}\s*$', '');
  IF btrim(COALESCE(v_model, '')) = '' THEN
    v_model := btrim(p_make_model_year);
  END IF;

  INSERT INTO public.vehicles (
    lot_name,
    lot_location,
    dealer_name,
    dealer_phone,
    car_model,
    car_year,
    plate_or_chassis,
    dealer_cash_price,
    dealer_net_weekly,
    finders_fee_ghs,
    weekly_commission_ghs,
    initial_deposit,
    transmission,
    status,
    insurance_tracker_terms,
    vehicle_category,
    condition,
    specs_summary,
    contract_duration_months,
    owner_type,
    approval_status,
    driver_all_in_daily,
    driver_all_in_weekly,
    driver_all_in_monthly
  )
  VALUES (
    btrim(p_dealer_name),
    btrim(COALESCE(p_lot_location, '')),
    btrim(p_dealer_name),
    btrim(p_dealer_phone),
    v_model,
    v_year,
    '',
    0,
    p_base_weekly_rate,
    0,
    0,
    p_base_deposit,
    'Automatic',
    'Available',
    btrim(COALESCE(p_insurance_gps_terms, '')),
    v_category,
    v_condition,
    btrim(COALESCE(p_specs_summary, '')),
    p_contract_months,
    v_owner_type,
    'pending_review',
    ROUND(COALESCE(p_base_weekly_rate, 0) / 6, 2),
    p_base_weekly_rate,
    ROUND(COALESCE(p_base_weekly_rate, 0) * 4.33, 2)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_owner_vehicle(text, text, text, text, text, text, text, text, numeric, numeric, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_owner_vehicle(text, text, text, text, text, text, text, text, numeric, numeric, integer, text) TO anon, authenticated;
