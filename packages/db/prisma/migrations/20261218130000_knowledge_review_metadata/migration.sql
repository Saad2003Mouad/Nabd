-- Additive review metadata for catalog/evidence provenance.
-- Existing rows keep their previous review status and reviewedAt remains null.

ALTER TABLE "DrugBrand"
  ADD COLUMN "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
  ADD COLUMN "reviewedAt" TIMESTAMP(3);

CREATE INDEX "DrugBrand_reviewStatus_normalizedName_idx" ON "DrugBrand"("reviewStatus", "normalizedName");

ALTER TABLE "ActiveIngredient" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "DrugProduct" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "ClinicalEvidenceRecord" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "GuidelineRecommendation" ADD COLUMN "reviewedAt" TIMESTAMP(3);
