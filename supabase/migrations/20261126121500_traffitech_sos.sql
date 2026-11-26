CREATE TABLE IF NOT EXISTS public.sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  driver_name text NOT NULL,
  driver_phone text NOT NULL,
  vehicle_summary text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  accuracy_meters numeric,
  google_maps_url text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK (latitude BETWEEN -90 AND 90),
  CHECK (longitude BETWEEN -180 AND 180)
);

CREATE INDEX IF NOT EXISTS sos_alerts_active_created_idx
  ON public.sos_alerts (created_at DESC)
  WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS sos_alerts_one_active_per_driver_idx
  ON public.sos_alerts (driver_id)
  WHERE status = 'active';

ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.sos_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.sos_alerts TO authenticated;

DROP POLICY IF EXISTS sos_alerts_admin_select ON public.sos_alerts;
CREATE POLICY sos_alerts_admin_select
  ON public.sos_alerts
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS sos_alerts_admin_update ON public.sos_alerts;
CREATE POLICY sos_alerts_admin_update
  ON public.sos_alerts
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS sos_alerts_admin_delete ON public.sos_alerts;
CREATE POLICY sos_alerts_admin_delete
  ON public.sos_alerts
  FOR DELETE
  TO authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS public.traffitech_cameras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_name text NOT NULL,
  corridor text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  speed_limit_kmh integer NOT NULL DEFAULT 50,
  verified boolean NOT NULL DEFAULT true,
  reported_by_driver_id uuid REFERENCES public.drivers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (latitude BETWEEN -90 AND 90),
  CHECK (longitude BETWEEN -180 AND 180),
  CHECK (speed_limit_kmh IN (50, 90))
);

CREATE UNIQUE INDEX IF NOT EXISTS traffitech_cameras_location_coord_key
  ON public.traffitech_cameras (location_name, latitude, longitude);

CREATE INDEX IF NOT EXISTS traffitech_cameras_verified_idx
  ON public.traffitech_cameras (verified, created_at DESC);

ALTER TABLE public.traffitech_cameras ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.traffitech_cameras FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.traffitech_cameras TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.traffitech_cameras TO authenticated;

DROP POLICY IF EXISTS traffitech_cameras_public_verified_select ON public.traffitech_cameras;
CREATE POLICY traffitech_cameras_public_verified_select
  ON public.traffitech_cameras
  FOR SELECT
  TO anon
  USING (verified = true);

DROP POLICY IF EXISTS traffitech_cameras_admin_manage ON public.traffitech_cameras;
CREATE POLICY traffitech_cameras_admin_manage
  ON public.traffitech_cameras
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

INSERT INTO public.traffitech_cameras (
  location_name, corridor, latitude, longitude, speed_limit_kmh, verified
)
VALUES
  ('Densu River Bridge Weija Junction', 'Weija / N1', 5.5542, -0.3358, 50, true),
  ('Mallam Junction N1', 'Mallam / N1', 5.5736, -0.2839, 50, true),
  ('Kasoa Tollbooth/Highway', 'Kasoa Highway', 5.5345, -0.4168, 50, true),
  ('Apenkwa Interchange N1', 'Apenkwa / N1', 5.6052, -0.2367, 50, true),
  ('Achimota Overhead N1', 'Achimota / N1', 5.6194, -0.2278, 50, true),
  ('Fiesta Royal / Dzorwulu N1', 'Dzorwulu / N1', 5.6115, -0.2055, 50, true),
  ('Liberation Road Airport', 'Airport / Liberation Road', 5.6037, -0.1745, 50, true),
  ('Ring Road Central', 'Ring Road Central', 5.5689, -0.2064, 50, true)
ON CONFLICT (location_name, latitude, longitude) DO NOTHING;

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
  v_vehicle_summary := COALESCE(
    NULLIF(btrim(v_driver.preferred_vehicle), ''),
    NULLIF(btrim(v_driver.preferred_car), '')
  );

  IF v_driver.selected_vehicle_id IS NOT NULL THEN
    SELECT vehicle.*
    INTO v_vehicle
    FROM public.vehicles AS vehicle
    WHERE vehicle.id::text = v_driver.selected_vehicle_id
    LIMIT 1;

    IF FOUND THEN
      v_vehicle_summary := concat_ws(
        ' ',
        v_vehicle.car_year::text,
        v_vehicle.car_model,
        '—',
        COALESCE(v_vehicle.transmission, 'Automatic')
      );
      IF v_driver.vetting_status = 'Placed' THEN
        v_dealer_phone := v_vehicle.dealer_phone;
      END IF;
    END IF;
  END IF;

  v_maps_url := format('https://www.google.com/maps?q=%s,%s', p_latitude, p_longitude);

  PERFORM pg_advisory_xact_lock(hashtextextended('driver-sos:' || v_driver.id::text, 0));
  SELECT alert.id
  INTO v_alert_id
  FROM public.sos_alerts AS alert
  WHERE alert.driver_id = v_driver.id
    AND alert.status = 'active'
  LIMIT 1;

  IF FOUND THEN
    UPDATE public.sos_alerts
    SET latitude = p_latitude,
        longitude = p_longitude,
        accuracy_meters = p_accuracy,
        google_maps_url = v_maps_url,
        vehicle_summary = v_vehicle_summary
    WHERE id = v_alert_id;
  ELSE
    INSERT INTO public.sos_alerts (
      driver_id,
      driver_name,
      driver_phone,
      vehicle_summary,
      latitude,
      longitude,
      accuracy_meters,
      google_maps_url
    )
    VALUES (
      v_driver.id,
      v_driver.full_name,
      v_driver.phone_number,
      v_vehicle_summary,
      p_latitude,
      p_longitude,
      p_accuracy,
      v_maps_url
    )
    RETURNING id INTO v_alert_id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_alert_id,
    'google_maps_url', v_maps_url,
    'dealer_phone', NULLIF(btrim(v_dealer_phone), ''),
    'vehicle_summary', v_vehicle_summary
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
    location_name,
    latitude,
    longitude,
    speed_limit_kmh,
    verified,
    reported_by_driver_id
  )
  VALUES (
    btrim(p_location_name),
    p_latitude,
    p_longitude,
    p_speed_limit_kmh,
    true,
    v_driver.id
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
