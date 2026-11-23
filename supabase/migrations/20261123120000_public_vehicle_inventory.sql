ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS initial_deposit numeric(12, 2),
  ADD COLUMN IF NOT EXISTS transmission text NOT NULL DEFAULT 'Automatic',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Available',
  ADD COLUMN IF NOT EXISTS photo_url text;

UPDATE public.vehicles
SET status = 'Available'
WHERE status IS NULL;

UPDATE public.vehicles
SET transmission = 'Automatic'
WHERE transmission IS NULL OR btrim(transmission) = '';

ALTER TABLE public.vehicles
  ALTER COLUMN status SET DEFAULT 'Available',
  ALTER COLUMN status SET NOT NULL,
  ALTER COLUMN transmission SET DEFAULT 'Automatic',
  ALTER COLUMN transmission SET NOT NULL;

ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS selected_vehicle_id text,
  ADD COLUMN IF NOT EXISTS preferred_vehicle text;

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
  photo_url
FROM public.vehicles
WHERE status = 'Available';

REVOKE ALL PRIVILEGES ON TABLE public.vehicles FROM PUBLIC, anon;
REVOKE ALL PRIVILEGES ON TABLE public.available_vehicles FROM PUBLIC, anon;
GRANT ALL PRIVILEGES ON TABLE public.vehicles TO authenticated;
GRANT SELECT ON TABLE public.available_vehicles TO anon, authenticated;

DO $$
DECLARE
  column_grant record;
BEGIN
  FOR column_grant IN
    SELECT DISTINCT column_name, grantee
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'vehicles'
      AND privilege_type = 'SELECT'
      AND grantee IN ('PUBLIC', 'anon')
  LOOP
    IF column_grant.grantee = 'PUBLIC' THEN
      EXECUTE format(
        'REVOKE SELECT (%I) ON TABLE public.vehicles FROM PUBLIC',
        column_grant.column_name
      );
    ELSE
      EXECUTE format(
        'REVOKE SELECT (%I) ON TABLE public.vehicles FROM %I',
        column_grant.column_name,
        column_grant.grantee
      );
    END IF;
  END LOOP;
END;
$$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vehicle-photos',
  'vehicle-photos',
  true,
  5242880,
  ARRAY['image/jpeg']::text[]
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Operations upload vehicle photos'
  ) THEN
    CREATE POLICY "Operations upload vehicle photos"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'vehicle-photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Operations delete vehicle photos'
  ) THEN
    CREATE POLICY "Operations delete vehicle photos"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (bucket_id = 'vehicle-photos');
  END IF;
END;
$$;
