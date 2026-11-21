DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'drivers'
      AND policyname = 'Operations delete driver applications'
  ) THEN
    CREATE POLICY "Operations delete driver applications"
      ON public.drivers
      FOR DELETE
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Operations delete Ghana Card photos'
  ) THEN
    CREATE POLICY "Operations delete Ghana Card photos"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (bucket_id = 'ghana-card-photos');
  END IF;
END;
$$;
