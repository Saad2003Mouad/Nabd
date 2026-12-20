-- Additive clinical knowledge integrity hardening.
-- No existing table/column is dropped or renamed; all new columns are nullable
-- or have safe defaults so existing data is preserved in place.

CREATE TYPE "DrugStrengthKind" AS ENUM ('STRENGTH', 'CONCENTRATION', 'DOSE', 'TOTAL_PRODUCT_QUANTITY', 'UNKNOWN');

-- Explicit operational-use / license gate (defaults to denied).
ALTER TABLE "MedicalSourceLicense"
  ADD COLUMN "operationalUseAllowed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "restrictionReason" TEXT;

CREATE INDEX "MedicalSourceLicense_operationalUseAllowed_idx" ON "MedicalSourceLicense"("operationalUseAllowed");

-- Latest batch status mirrored on source versions so stale success cannot be shown.
ALTER TABLE "MedicalSourceVersion"
  ADD COLUMN "lastImportBatchId" TEXT,
  ADD COLUMN "lastImportStatus" "ClinicalImportStatus",
  ADD COLUMN "lastImportFinishedAt" TIMESTAMP(3);

-- Tamper-evident review audit trail fields.
ALTER TABLE "ClinicalReviewHistory"
  ADD COLUMN "reason" TEXT,
  ADD COLUMN "previousHash" TEXT,
  ADD COLUMN "entryHash" TEXT;

CREATE INDEX "ClinicalReviewHistory_entityType_entityId_entryHash_idx" ON "ClinicalReviewHistory"("entityType", "entityId", "entryHash");

-- Label/PDF processing provenance and OCR-needed flags.
ALTER TABLE "ClinicalSourceRecord"
  ADD COLUMN "processingStatus" TEXT,
  ADD COLUMN "ocrNeeded" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "extractionReason" TEXT,
  ADD COLUMN "priority" INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN "processedAt" TIMESTAMP(3);

CREATE INDEX "ClinicalSourceRecord_processingStatus_priority_idx" ON "ClinicalSourceRecord"("processingStatus", "priority");

ALTER TABLE "ClinicalSourceDocumentSection"
  ADD COLUMN "paragraphIndex" INTEGER,
  ADD COLUMN "rtl" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "isRawFallback" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "extractionReason" TEXT;

-- Ambiguity/match metadata on staging rows.
ALTER TABLE "ClinicalImportStagedRecord"
  ADD COLUMN "matchClassification" TEXT,
  ADD COLUMN "matchConfidence" DECIMAL(5,4),
  ADD COLUMN "candidateIds" JSONB,
  ADD COLUMN "reason" TEXT,
  ADD COLUMN "sourceNativeId" TEXT,
  ADD COLUMN "evidenceSource" TEXT;

-- Multi-route product relation preserving raw route text.
CREATE TABLE "DrugProductRoute" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "routeId" TEXT NOT NULL,
  "rawRoute" TEXT,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DrugProductRoute_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DrugProductRoute_productId_routeId_key" ON "DrugProductRoute"("productId", "routeId");
CREATE INDEX "DrugProductRoute_routeId_idx" ON "DrugProductRoute"("routeId");
CREATE INDEX "DrugProductRoute_productId_isPrimary_idx" ON "DrugProductRoute"("productId", "isPrimary");

ALTER TABLE "DrugProductRoute"
  ADD CONSTRAINT "DrugProductRoute_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DrugProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "DrugProductRoute_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "DrugRoute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Strength parsing provenance on product ingredients.
ALTER TABLE "DrugProductIngredient"
  ADD COLUMN "strengthRaw" TEXT,
  ADD COLUMN "strengthKind" "DrugStrengthKind" NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN "strengthParseReason" TEXT;

-- Cross-source candidates: stored without auto-linking canonical rows.
CREATE TABLE "ClinicalCrosswalkCandidate" (
  "id" TEXT NOT NULL,
  "batchId" TEXT,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "sourceSystem" TEXT NOT NULL,
  "sourceNativeId" TEXT NOT NULL,
  "targetSystem" TEXT,
  "targetId" TEXT,
  "matchClassification" TEXT NOT NULL,
  "confidence" DECIMAL(5,4),
  "reason" TEXT,
  "candidates" JSONB,
  "evidenceSource" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClinicalCrosswalkCandidate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClinicalCrosswalkCandidate_entityType_entityId_idx" ON "ClinicalCrosswalkCandidate"("entityType", "entityId");
CREATE INDEX "ClinicalCrosswalkCandidate_sourceSystem_sourceNativeId_idx" ON "ClinicalCrosswalkCandidate"("sourceSystem", "sourceNativeId");
CREATE INDEX "ClinicalCrosswalkCandidate_matchClassification_idx" ON "ClinicalCrosswalkCandidate"("matchClassification");
CREATE INDEX "ClinicalCrosswalkCandidate_batchId_idx" ON "ClinicalCrosswalkCandidate"("batchId");

ALTER TABLE "ClinicalCrosswalkCandidate"
  ADD CONSTRAINT "ClinicalCrosswalkCandidate_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ClinicalImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Provenance for extracted guideline recommendations.
ALTER TABLE "GuidelineRecommendation"
  ADD COLUMN "sourceRecordId" TEXT,
  ADD COLUMN "sourceLocator" TEXT,
  ADD COLUMN "sourcePageNumber" INTEGER,
  ADD COLUMN "extractionMethod" TEXT;

CREATE INDEX "GuidelineRecommendation_sourceRecordId_idx" ON "GuidelineRecommendation"("sourceRecordId");
