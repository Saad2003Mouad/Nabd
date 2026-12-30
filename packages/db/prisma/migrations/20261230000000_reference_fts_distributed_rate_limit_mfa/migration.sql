-- Safe additive migration: Reference Library FTS index, S3/R2 storage separation metadata,
-- distributed RateLimitBucket store, and UserMfaFactor scaffolding.

ALTER TABLE "ClinicalSourceDocument"
  ADD COLUMN IF NOT EXISTS "storageProvider" TEXT,
  ADD COLUMN IF NOT EXISTS "objectStorageKey" TEXT;

CREATE INDEX IF NOT EXISTS "ClinicalSourceDocumentSection_fts_idx"
  ON "ClinicalSourceDocumentSection"
  USING GIN (to_tsvector('simple', coalesce("sectionTitle", '') || ' ' || coalesce("content", '')));

CREATE TABLE IF NOT EXISTS "RateLimitBucket" (
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "resetAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "RateLimitBucket_resetAt_idx" ON "RateLimitBucket"("resetAt");

CREATE TABLE IF NOT EXISTS "UserMfaFactor" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'TOTP',
  "label" TEXT,
  "secretEncrypted" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "verifiedAt" TIMESTAMP(3),
  "lastUsedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserMfaFactor_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UserMfaFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "UserMfaFactor_userId_status_idx" ON "UserMfaFactor"("userId", "status");
