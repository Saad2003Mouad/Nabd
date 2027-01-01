-- Additive, data-safe schema extension for HealthArticle rich metadata, cover images,
-- and bilingual slug+locale uniqueness (enables clean /articles/<slug> in both AR & EN).

DROP INDEX IF EXISTS "HealthArticle_slug_key";

ALTER TABLE "HealthArticle"
  ADD COLUMN IF NOT EXISTS "coverImageUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "coverImageAlt" TEXT,
  ADD COLUMN IF NOT EXISTS "readMinutes" INTEGER,
  ADD COLUMN IF NOT EXISTS "keyPoints" JSONB,
  ADD COLUMN IF NOT EXISTS "seekCare" JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS "HealthArticle_slug_locale_key"
  ON "HealthArticle"("slug", "locale");
