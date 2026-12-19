CREATE TABLE IF NOT EXISTS private.owner_submission_attempts (
  phone_key text PRIMARY KEY,
  failed_attempts smallint NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz
);

REVOKE ALL ON TABLE private.owner_submission_attempts FROM PUBLIC, anon, authenticated;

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
SET search_path = pg_catalog, public, private, storage, pg_temp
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
  v_locked_until timestamptz;
BEGIN
  v_owner_type := btrim(COALESCE(p_owner_type, ''));
  v_category := btrim(COALESCE(p_vehicle_category, ''));
  v_condition := btrim(COALESCE(p_condition, ''));
  v_phone := regexp_replace(COALESCE(p_diaspora_owner_phone, p_dealer_phone, ''), '[^0-9]', '', 'g');
  IF length(v_phone) >= 7 THEN
    v_phone_key := encode(digest(v_phone, 'sha256'), 'hex');
    SELECT a.locked_until INTO v_locked_until
    FROM private.owner_submission_attempts AS a
    WHERE a.phone_key = v_phone_key;
    IF v_locked_until IS NOT NULL AND v_locked_until > clock_timestamp() THEN
      RAISE EXCEPTION 'Too many submission attempts. Please wait 15 minutes and try again.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_owner_type NOT IN ('Private Car Owner (Ghana)', 'Private Motorbike Owner (Ghana)', 'Diaspora / Overseas Vehicle Owner', 'Commercial Dealership / Lot') THEN
    RAISE EXCEPTION 'Invalid owner type';
  END IF;
  IF v_category NOT IN ('Compact Car', 'Electric Vehicle (EV)', 'Motorbike') THEN RAISE EXCEPTION 'Invalid vehicle category'; END IF;
  IF v_condition NOT IN ('Brand New', 'Slightly Used') THEN RAISE EXCEPTION 'Invalid vehicle condition'; END IF;
  IF btrim(COALESCE(p_make_model_year, '')) = '' THEN RAISE EXCEPTION 'Make, model and year are required'; END IF;
  IF COALESCE(p_base_deposit, 0) < 0 OR COALESCE(p_base_weekly_rate, 0) < 0 THEN RAISE EXCEPTION 'Rates must not be negative'; END IF;
  IF COALESCE(p_contract_months, 0) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Contract duration is invalid'; END IF;
  IF p_inspection_lat IS NOT NULL AND p_inspection_lat NOT BETWEEN -90 AND 90 THEN RAISE EXCEPTION 'Inspection latitude is invalid'; END IF;
  IF p_inspection_lng IS NOT NULL AND p_inspection_lng NOT BETWEEN -180 AND 180 THEN RAISE EXCEPTION 'Inspection longitude is invalid'; END IF;
  IF NULLIF(btrim(COALESCE(p_diaspora_owner_email, '')), '') IS NOT NULL
     AND p_diaspora_owner_email !~* '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$'
  THEN RAISE EXCEPTION 'Diaspora owner email is invalid'; END IF;
  IF p_photo_url IS NOT NULL AND p_photo_url <> ''
     AND p_photo_url !~ '^https?://[^/]+/storage/v1/object/public/vehicle-photos/[A-Za-z0-9._/-]+\.jpg$'
  THEN RAISE EXCEPTION 'Vehicle photo URL is invalid'; END IF;

  v_year := NULL;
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
    btrim(COALESCE(p_diaspora_owner_name, p_dealer_name)), btrim(COALESCE(p_lot_location, '')),
    btrim(COALESCE(p_diaspora_owner_name, p_dealer_name)), btrim(COALESCE(p_diaspora_owner_phone, p_dealer_phone)), btrim(COALESCE(p_plate_number, '')),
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
    ROUND(COALESCE(p_base_weekly_rate, 0) / 6, 2), p_base_weekly_rate,
    ROUND(COALESCE(p_base_weekly_rate, 0) * 4.33, 2)
  )
  RETURNING id INTO v_id;

  IF length(v_phone) >= 7 THEN
    INSERT INTO private.owner_submission_attempts (phone_key, failed_attempts)
    VALUES (v_phone_key, 1)
    ON CONFLICT (phone_key) DO UPDATE
    SET failed_attempts = CASE WHEN private.owner_submission_attempts.window_started_at <= now() - interval '15 minutes'
      THEN 1 ELSE private.owner_submission_attempts.failed_attempts + 1 END,
      window_started_at = CASE WHEN private.owner_submission_attempts.window_started_at <= now() - interval '15 minutes'
      THEN now() ELSE private.owner_submission_attempts.window_started_at END,
      locked_until = CASE WHEN (
        CASE WHEN private.owner_submission_attempts.window_started_at <= now() - interval '15 minutes'
          THEN 1 ELSE private.owner_submission_attempts.failed_attempts + 1 END
      ) >= 10 THEN now() + interval '15 minutes' ELSE NULL END;
  END IF;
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

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vehicle-photos',
  'vehicle-photos',
  true,
  5242880,
  ARRAY['image/jpeg']::text[]
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Owner submissions upload vehicle photos" ON storage.objects;
CREATE POLICY "Owner submissions upload vehicle photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'vehicle-photos'
    AND name ~ '^owner-submissions/[0-9a-f-]+\.jpg$'
  );
