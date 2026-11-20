ALTER TABLE public.drivers
  ADD COLUMN IF NOT EXISTS ghana_card_photo text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ghana-card-photos',
  'ghana-card-photos',
  false,
  5242880,
  ARRAY['image/jpeg']::text[]
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Applicants upload Ghana Card photos'
  ) THEN
    CREATE POLICY "Applicants upload Ghana Card photos"
      ON storage.objects
      FOR INSERT
      TO anon
      WITH CHECK (bucket_id = 'ghana-card-photos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Operations view Ghana Card photos'
  ) THEN
    CREATE POLICY "Operations view Ghana Card photos"
      ON storage.objects
      FOR SELECT
      TO authenticated
      USING (bucket_id = 'ghana-card-photos');
  END IF;
END;
$$;
