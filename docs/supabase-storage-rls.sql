-- NABD uses the service key only from services/api. Direct client access is not
-- part of this design. This script does not create buckets or change their
-- public/private setting; it checks the five existing buckets before adding
-- restrictive policies that deny anon/authenticated writes and private reads.

DO $nabd_storage_check$
DECLARE
  missing_buckets TEXT;
  wrong_visibility TEXT;
BEGIN
  SELECT string_agg(expected.bucket_id, ', ')
    INTO missing_buckets
    FROM (VALUES
      ('patient-documents'),
      ('lab-reports'),
      ('doctor-verification'),
      ('organization-documents'),
      ('public-media')
    ) AS expected(bucket_id)
    LEFT JOIN storage.buckets bucket ON bucket.id = expected.bucket_id
    WHERE bucket.id IS NULL;

  IF missing_buckets IS NOT NULL THEN
    RAISE EXCEPTION 'Create these required Supabase Storage buckets in the dashboard first: %', missing_buckets;
  END IF;

  SELECT string_agg(expected.bucket_id, ', ')
    INTO wrong_visibility
    FROM (VALUES
      ('patient-documents', false),
      ('lab-reports', false),
      ('doctor-verification', false),
      ('organization-documents', false),
      ('public-media', true)
    ) AS expected(bucket_id, is_public)
    JOIN storage.buckets bucket ON bucket.id = expected.bucket_id
    WHERE bucket.public IS DISTINCT FROM expected.is_public;

  IF wrong_visibility IS NOT NULL THEN
    RAISE EXCEPTION 'Correct bucket visibility in the dashboard before applying policies. Misconfigured: %', wrong_visibility;
  END IF;
END
$nabd_storage_check$;

-- Restrictive policies are combined with existing permissive policies using
-- AND. They prevent legacy broad client policies from exposing NABD buckets.
-- The service-role secret bypasses RLS; every such request is authorized in
-- services/api before the Storage REST call. Public GETs from public-media
-- intentionally bypass RLS because the bucket itself is public; client writes
-- remain denied by the restrictive policy.
DROP POLICY IF EXISTS "nabd_storage_server_only" ON storage.objects;

CREATE POLICY "nabd_storage_server_only"
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (bucket_id NOT IN (
    'patient-documents',
    'lab-reports',
    'doctor-verification',
    'organization-documents',
    'public-media'
  ))
  WITH CHECK (bucket_id NOT IN (
    'patient-documents',
    'lab-reports',
    'doctor-verification',
    'organization-documents',
    'public-media'
  ));
