-- Preserve legacy attachment bytes while allowing verified objects to move to
-- the existing private Supabase Storage buckets. This migration does not
-- delete or rewrite any existing attachment data.
ALTER TABLE "MessageAttachment"
  ALTER COLUMN "data" DROP NOT NULL;

ALTER TABLE "MessageAttachment"
  ADD COLUMN "fileObjectId" TEXT;

CREATE UNIQUE INDEX "MessageAttachment_fileObjectId_key"
  ON "MessageAttachment"("fileObjectId");

ALTER TABLE "MessageAttachment"
  ADD CONSTRAINT "MessageAttachment_fileObjectId_fkey"
  FOREIGN KEY ("fileObjectId") REFERENCES "FileObject"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
