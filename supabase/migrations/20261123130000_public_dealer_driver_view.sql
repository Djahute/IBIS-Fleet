CREATE OR REPLACE VIEW public.dealer_verified_drivers
WITH (security_barrier = true)
AS
WITH verified_drivers AS (
  SELECT
    id,
    regexp_split_to_array(COALESCE(btrim(full_name), ''), '\s+') AS name_parts,
    regexp_replace(COALESCE(phone_number, ''), '[^0-9]', '', 'g') AS phone_digits,
    area_of_residence,
    license_class,
    app_rating,
    years_experience,
    payment_preference,
    deposit_ready
  FROM public.drivers
  WHERE vetting_status = 'Verified'
)
SELECT
  id,
  CASE
    WHEN COALESCE(array_length(name_parts, 1), 0) < 2 THEN COALESCE(name_parts[1], '')
    ELSE name_parts[1] || ' ' ||
      upper(left(name_parts[array_length(name_parts, 1)], 1)) || '.'
  END AS display_name,
  CASE
    WHEN length(phone_digits) < 5 THEN '***'
    ELSE left(phone_digits, 3) || ' *** **' || right(phone_digits, 2)
  END AS masked_phone,
  area_of_residence,
  license_class,
  app_rating,
  years_experience,
  payment_preference,
  deposit_ready
FROM verified_drivers;

REVOKE ALL PRIVILEGES ON TABLE public.dealer_verified_drivers FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.dealer_verified_drivers TO anon, authenticated;
REVOKE SELECT ON TABLE public.drivers FROM PUBLIC, anon;

DO $$
DECLARE
  column_grant record;
BEGIN
  FOR column_grant IN
    SELECT DISTINCT column_name, grantee
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'drivers'
      AND privilege_type = 'SELECT'
      AND grantee IN ('PUBLIC', 'anon')
  LOOP
    IF column_grant.grantee = 'PUBLIC' THEN
      EXECUTE format(
        'REVOKE SELECT (%I) ON TABLE public.drivers FROM PUBLIC',
        column_grant.column_name
      );
    ELSE
      EXECUTE format(
        'REVOKE SELECT (%I) ON TABLE public.drivers FROM %I',
        column_grant.column_name,
        column_grant.grantee
      );
    END IF;
  END LOOP;
END;
$$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ghana-card-photos',
  'ghana-card-photos',
  false,
  5242880,
  ARRAY['image/jpeg']::text[]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
