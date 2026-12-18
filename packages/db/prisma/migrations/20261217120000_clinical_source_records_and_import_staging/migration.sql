-- Adds the clinical-knowledge source-record, section, and import-staging tables
-- that were declared in the Prisma schema after the foundation migration was generated.
-- Additive only; no existing tables or data are modified.

-- CreateEnum
CREATE TYPE "ClinicalStagingStatus" AS ENUM ('STAGED', 'MAPPED', 'IMPORTED', 'UNMATCHED', 'REJECTED');

-- CreateTable
CREATE TABLE "ClinicalSourceRecord" (
    "id" TEXT NOT NULL,
    "sourceDocumentId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "recordType" TEXT NOT NULL,
    "sourceLocator" TEXT,
    "sourceUrl" TEXT,
    "recordChecksum" TEXT,
    "metadata" JSONB,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalSourceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalSourceDocumentSection" (
    "id" TEXT NOT NULL,
    "sourceRecordId" TEXT NOT NULL,
    "sectionCode" TEXT NOT NULL,
    "sectionTitle" TEXT,
    "content" TEXT NOT NULL,
    "language" TEXT,
    "pageNumber" INTEGER,
    "sourceLocator" TEXT,
    "sectionOrder" INTEGER NOT NULL DEFAULT 0,
    "checksum" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalSourceDocumentSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalImportStagedRecord" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "externalRecordId" TEXT NOT NULL,
    "sourceLocator" TEXT,
    "recordChecksum" TEXT,
    "normalizedData" JSONB,
    "status" "ClinicalStagingStatus" NOT NULL DEFAULT 'STAGED',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalImportStagedRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClinicalSourceRecord_recordType_reviewStatus_idx" ON "ClinicalSourceRecord"("recordType", "reviewStatus");

-- CreateIndex
CREATE INDEX "ClinicalSourceRecord_sourceLocator_idx" ON "ClinicalSourceRecord"("sourceLocator");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalSourceRecord_sourceDocumentId_externalId_key" ON "ClinicalSourceRecord"("sourceDocumentId", "externalId");

-- CreateIndex
CREATE INDEX "ClinicalSourceDocumentSection_sectionCode_language_idx" ON "ClinicalSourceDocumentSection"("sectionCode", "language");

-- CreateIndex
CREATE INDEX "ClinicalSourceDocumentSection_sourceRecordId_sectionOrder_idx" ON "ClinicalSourceDocumentSection"("sourceRecordId", "sectionOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalSourceDocumentSection_sourceRecordId_sectionCode_so_key" ON "ClinicalSourceDocumentSection"("sourceRecordId", "sectionCode", "sourceLocator");

-- CreateIndex
CREATE INDEX "ClinicalImportStagedRecord_batchId_status_entityType_idx" ON "ClinicalImportStagedRecord"("batchId", "status", "entityType");

-- CreateIndex
CREATE INDEX "ClinicalImportStagedRecord_entityType_externalRecordId_idx" ON "ClinicalImportStagedRecord"("entityType", "externalRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalImportStagedRecord_batchId_entityType_externalRecor_key" ON "ClinicalImportStagedRecord"("batchId", "entityType", "externalRecordId");

-- AddForeignKey
ALTER TABLE "ClinicalSourceRecord" ADD CONSTRAINT "ClinicalSourceRecord_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "ClinicalSourceDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSourceDocumentSection" ADD CONSTRAINT "ClinicalSourceDocumentSection_sourceRecordId_fkey" FOREIGN KEY ("sourceRecordId") REFERENCES "ClinicalSourceRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalImportStagedRecord" ADD CONSTRAINT "ClinicalImportStagedRecord_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ClinicalImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
