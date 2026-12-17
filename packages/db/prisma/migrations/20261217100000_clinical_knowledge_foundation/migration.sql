-- CreateEnum
CREATE TYPE "KnowledgeReviewStatus" AS ENUM ('IMPORTED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "KnowledgeReviewDecision" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'REQUESTED_CHANGES', 'EXPIRED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "MedicalSourceKind" AS ENUM ('REGULATORY_DATABASE', 'TERMINOLOGY', 'GUIDELINE', 'RESEARCH_DATASET', 'NATIONAL_FORMULARY', 'LABORATORY_REFERENCE', 'CLINICAL_PUBLICATION', 'OTHER');

-- CreateEnum
CREATE TYPE "SourceVerificationStatus" AS ENUM ('UNVERIFIED', 'VERIFIED', 'NEEDS_REVIEW', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "SourceLicenseStatus" AS ENUM ('UNKNOWN', 'ALLOWED', 'PROHIBITED', 'CONDITIONAL', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "SourceLicenseUse" AS ENUM ('COMMERCIAL', 'NON_COMMERCIAL', 'INTERNAL_RESEARCH', 'PUBLIC_DOMAIN', 'CUSTOM', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SourceVersionStatus" AS ENUM ('ANNOUNCED', 'AVAILABLE', 'IMPORTED', 'DEPRECATED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ClinicalImportStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED', 'CANCELLED', 'ROLLED_BACK');

-- CreateEnum
CREATE TYPE "ClinicalImportErrorSeverity" AS ENUM ('WARNING', 'ERROR', 'FATAL');

-- CreateEnum
CREATE TYPE "ClinicalEvidenceRelation" AS ENUM ('SUPPORTS', 'CONTRADICTS', 'NEUTRAL', 'CONTEXT');

-- CreateEnum
CREATE TYPE "IngredientType" AS ENUM ('ACTIVE', 'EXCIPIENT', 'BIOLOGIC', 'VACCINE', 'OTHER');

-- CreateEnum
CREATE TYPE "ProductKind" AS ENUM ('GENERIC', 'BRANDED_GENERIC', 'BRAND', 'COMBINATION', 'BIOLOGIC', 'VACCINE', 'OTHER');

-- CreateEnum
CREATE TYPE "DrugRegulatoryStatus" AS ENUM ('UNKNOWN', 'REGISTERED', 'PENDING', 'SUSPENDED', 'WITHDRAWN', 'REJECTED', 'NOT_REGISTERED');

-- CreateEnum
CREATE TYPE "LocalAvailabilityStatus" AS ENUM ('UNKNOWN', 'AVAILABLE', 'LIMITED', 'UNAVAILABLE', 'DISCONTINUED');

-- CreateEnum
CREATE TYPE "ClinicalInteractionSeverity" AS ENUM ('UNKNOWN', 'CONTRAINDICATED', 'MAJOR', 'MODERATE', 'MINOR');

-- CreateEnum
CREATE TYPE "DrugSafetyRuleType" AS ENUM ('CONTRAINDICATION', 'PRECAUTION', 'DUPLICATE_INGREDIENT', 'ALLERGY_CROSS_REACTIVITY', 'RENAL_RESTRICTION', 'HEPATIC_RESTRICTION', 'PREGNANCY', 'BREASTFEEDING', 'AGE_RESTRICTION', 'OTHER');

-- CreateEnum
CREATE TYPE "DosePatientGroup" AS ENUM ('ADULT', 'PEDIATRIC', 'NEONATAL', 'GERIATRIC', 'PREGNANCY', 'BREASTFEEDING', 'ALL', 'OTHER');

-- CreateEnum
CREATE TYPE "DoseFrequencyUnit" AS ENUM ('PER_DAY', 'PER_HOUR', 'AS_NEEDED', 'ONCE', 'OTHER');

-- CreateEnum
CREATE TYPE "DoseAdjustmentOrgan" AS ENUM ('RENAL', 'HEPATIC', 'DIALYSIS', 'OTHER');

-- CreateEnum
CREATE TYPE "LaboratoryTestCategory" AS ENUM ('HEMATOLOGY', 'CHEMISTRY', 'MICROBIOLOGY', 'IMMUNOLOGY', 'COAGULATION', 'URINALYSIS', 'ENDOCRINOLOGY', 'PATHOLOGY', 'OTHER');

-- CreateEnum
CREATE TYPE "LaboratorySpecimenType" AS ENUM ('BLOOD', 'SERUM', 'PLASMA', 'URINE', 'STOOL', 'SALIVA', 'CSF', 'TISSUE', 'SWAB', 'OTHER');

-- CreateEnum
CREATE TYPE "CalculatorCategory" AS ENUM ('VITAL_SIGNS', 'RISK_SCORE', 'DRUG_DOSING', 'LABORATORY', 'PEDIATRICS', 'CARDIOLOGY', 'RENAL', 'OTHER');

-- CreateEnum
CREATE TYPE "CalculatorValueType" AS ENUM ('NUMBER', 'INTEGER', 'BOOLEAN', 'ENUM', 'DATE', 'TEXT');

-- CreateEnum
CREATE TYPE "GuidelineRecommendationStrength" AS ENUM ('STRONG_FOR', 'CONDITIONAL_FOR', 'CONDITIONAL_AGAINST', 'STRONG_AGAINST', 'NOT_RATED');

-- CreateEnum
CREATE TYPE "ClinicalEvidenceType" AS ENUM ('REGULATORY_LABEL', 'SYSTEMATIC_REVIEW', 'RANDOMIZED_TRIAL', 'OBSERVATIONAL_STUDY', 'GUIDELINE', 'TEXTBOOK', 'EXPERT_CONSENSUS', 'DATASET', 'OTHER');

-- AlterTable
ALTER TABLE "ClinicalCalculation" ADD COLUMN     "knowledgeVersionId" TEXT;

-- CreateTable
CREATE TABLE "MedicalSource" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publisher" TEXT,
    "kind" "MedicalSourceKind" NOT NULL,
    "description" TEXT,
    "homepageUrl" TEXT,
    "countryCode" TEXT,
    "verificationStatus" "SourceVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verifiedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicalSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalSourceLicense" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "identifier" TEXT,
    "name" TEXT NOT NULL,
    "termsUrl" TEXT,
    "useType" "SourceLicenseUse" NOT NULL DEFAULT 'UNKNOWN',
    "commercialUse" "SourceLicenseStatus" NOT NULL DEFAULT 'UNKNOWN',
    "redistribution" "SourceLicenseStatus" NOT NULL DEFAULT 'UNKNOWN',
    "attributionRequired" BOOLEAN,
    "shareAlike" BOOLEAN,
    "notes" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicalSourceLicense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicalSourceVersion" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "licenseId" TEXT,
    "version" TEXT NOT NULL,
    "releaseDate" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "sourceUrl" TEXT,
    "checksum" TEXT,
    "status" "SourceVersionStatus" NOT NULL DEFAULT 'AVAILABLE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicalSourceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceRecordIdentifier" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "sourceVersionId" TEXT,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "sourceUrl" TEXT,
    "recordChecksum" TEXT,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SourceRecordIdentifier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalEvidenceRecord" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT,
    "sourceVersionId" TEXT,
    "licenseId" TEXT,
    "externalId" TEXT,
    "type" "ClinicalEvidenceType" NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT,
    "publisher" TEXT,
    "doi" TEXT,
    "pmid" TEXT,
    "url" TEXT,
    "publishedAt" TIMESTAMP(3),
    "accessedAt" TIMESTAMP(3),
    "evidenceLevel" TEXT,
    "summary" TEXT,
    "checksum" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalEvidenceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalEvidenceLink" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "context" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalEvidenceLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalReviewHistory" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "decision" "KnowledgeReviewDecision" NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "comment" TEXT,
    "previousState" JSONB,
    "nextState" JSONB,

    CONSTRAINT "ClinicalReviewHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalSourceDocument" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "sourceVersionId" TEXT,
    "licenseId" TEXT,
    "externalId" TEXT,
    "title" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "language" TEXT,
    "countryCode" TEXT,
    "checksum" TEXT,
    "effectiveAt" TIMESTAMP(3),
    "retrievedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalSourceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalImportBatch" (
    "id" TEXT NOT NULL,
    "sourceVersionId" TEXT NOT NULL,
    "createdById" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "importerVersion" TEXT NOT NULL,
    "inputChecksum" TEXT NOT NULL,
    "status" "ClinicalImportStatus" NOT NULL DEFAULT 'QUEUED',
    "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "recordsRead" INTEGER NOT NULL DEFAULT 0,
    "recordsCreated" INTEGER NOT NULL DEFAULT 0,
    "recordsUpdated" INTEGER NOT NULL DEFAULT 0,
    "recordsSkipped" INTEGER NOT NULL DEFAULT 0,
    "recordsFailed" INTEGER NOT NULL DEFAULT 0,
    "summary" JSONB,

    CONSTRAINT "ClinicalImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalImportError" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "severity" "ClinicalImportErrorSeverity" NOT NULL,
    "entityType" TEXT,
    "externalRecordId" TEXT,
    "errorCode" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "details" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalImportError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActiveIngredient" (
    "id" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "ingredientType" "IngredientType" NOT NULL DEFAULT 'ACTIVE',
    "description" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActiveIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActiveIngredientSynonym" (
    "id" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "language" TEXT,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActiveIngredientSynonym_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugManufacturer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "countryCode" TEXT,
    "website" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugManufacturer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugBrand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "manufacturerId" TEXT,
    "countryCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugBrand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugDosageForm" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrugDosageForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugRoute" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrugRoute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugProduct" (
    "id" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "kind" "ProductKind" NOT NULL DEFAULT 'GENERIC',
    "dosageFormId" TEXT,
    "routeId" TEXT,
    "manufacturerId" TEXT,
    "brandId" TEXT,
    "packageDescription" TEXT,
    "countryCode" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugProductIngredient" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "ingredientId" TEXT NOT NULL,
    "strengthValue" DECIMAL(14,6),
    "strengthUnitId" TEXT,
    "basisValue" DECIMAL(14,6),
    "basisUnitId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrugProductIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugClassification" (
    "id" TEXT NOT NULL,
    "sourceVersionId" TEXT,
    "system" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER,
    "parentId" TEXT,
    "validFrom" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugClassification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugProductClassification" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "classificationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrugProductClassification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocalMarketProduct" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'YE',
    "registrationNumber" TEXT,
    "registrationAuthority" TEXT,
    "regulatoryStatus" "DrugRegulatoryStatus" NOT NULL DEFAULT 'UNKNOWN',
    "registrationDate" TIMESTAMP(3),
    "registrationExpiresAt" TIMESTAMP(3),
    "localBrandName" TEXT,
    "localManufacturerId" TEXT,
    "authorizedAgent" TEXT,
    "countryOfOrigin" TEXT,
    "packageDescription" TEXT,
    "availabilityStatus" "LocalAvailabilityStatus" NOT NULL DEFAULT 'UNKNOWN',
    "availabilityVerifiedAt" TIMESTAMP(3),
    "sourceId" TEXT,
    "sourceVersionId" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LocalMarketProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocalProductPrice" (
    "id" TEXT NOT NULL,
    "localMarketProductId" TEXT NOT NULL,
    "amount" DECIMAL(14,4) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "packageDescription" TEXT,
    "sourceUrl" TEXT,
    "sourceId" TEXT,
    "sourceVersionId" TEXT,
    "observedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocalProductPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugInteraction" (
    "id" TEXT NOT NULL,
    "ingredientAId" TEXT NOT NULL,
    "ingredientBId" TEXT NOT NULL,
    "severity" "ClinicalInteractionSeverity" NOT NULL DEFAULT 'UNKNOWN',
    "description" TEXT,
    "mechanism" TEXT,
    "clinicalEffects" TEXT,
    "management" TEXT,
    "evidenceSummary" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "lastVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugInteractionEvidence" (
    "id" TEXT NOT NULL,
    "interactionId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrugInteractionEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugSafetyRule" (
    "id" TEXT NOT NULL,
    "ingredientId" TEXT,
    "productId" TEXT,
    "ruleType" "DrugSafetyRuleType" NOT NULL,
    "conditionCode" TEXT,
    "conditionSystem" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "recommendation" TEXT,
    "evidenceSummary" TEXT,
    "applicability" JSONB,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DrugSafetyRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrugSafetyRuleEvidence" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrugSafetyRuleEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllergyCrossReactivity" (
    "id" TEXT NOT NULL,
    "ingredientAId" TEXT NOT NULL,
    "ingredientBId" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "estimatedRisk" TEXT,
    "clinicalNotes" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AllergyCrossReactivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllergyCrossReactivityEvidence" (
    "id" TEXT NOT NULL,
    "crossReactivityId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AllergyCrossReactivityEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoseGuideline" (
    "id" TEXT NOT NULL,
    "ingredientId" TEXT,
    "productId" TEXT,
    "sourceVersionId" TEXT NOT NULL,
    "indicationCode" TEXT,
    "indicationSystem" TEXT,
    "indicationText" TEXT,
    "patientGroup" "DosePatientGroup" NOT NULL DEFAULT 'ALL',
    "routeId" TEXT,
    "minimumAge" DECIMAL(8,3),
    "maximumAge" DECIMAL(8,3),
    "ageUnit" TEXT,
    "minimumWeightKg" DECIMAL(8,3),
    "maximumWeightKg" DECIMAL(8,3),
    "doseMinimum" DECIMAL(14,6),
    "doseMaximum" DECIMAL(14,6),
    "doseUnitId" TEXT,
    "dosePerKg" BOOLEAN NOT NULL DEFAULT false,
    "frequencyValue" DECIMAL(8,3),
    "frequencyUnit" "DoseFrequencyUnit",
    "durationMinimumDays" INTEGER,
    "durationMaximumDays" INTEGER,
    "maximumDailyDose" DECIMAL(14,6),
    "maximumDailyUnitId" TEXT,
    "applicability" JSONB,
    "warnings" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "effectiveAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoseGuideline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoseAdjustment" (
    "id" TEXT NOT NULL,
    "guidelineId" TEXT NOT NULL,
    "organ" "DoseAdjustmentOrgan" NOT NULL,
    "conditionCode" TEXT,
    "conditionSystem" TEXT,
    "description" TEXT NOT NULL,
    "adjustment" JSONB NOT NULL,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoseAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoseGuidelineEvidence" (
    "id" TEXT NOT NULL,
    "guidelineId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoseGuidelineEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalUnit" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "system" TEXT,
    "dimension" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryTest" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "category" "LaboratoryTestCategory" NOT NULL DEFAULT 'OTHER',
    "loincCode" TEXT,
    "description" TEXT,
    "methodNotes" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LaboratoryTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryTestSynonym" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "language" TEXT,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryTestSynonym_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratorySpecimen" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "LaboratorySpecimenType" NOT NULL DEFAULT 'OTHER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratorySpecimen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryTestSpecimen" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "specimenId" TEXT NOT NULL,
    "isPreferred" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryTestSpecimen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryMethod" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryTestMethod" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "methodId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryTestMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryTestUnit" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "isPreferred" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryTestUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryReferenceRange" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "sourceVersionId" TEXT,
    "organizationId" TEXT,
    "specimenId" TEXT,
    "methodId" TEXT,
    "sex" "Gender",
    "pregnancyTrimester" INTEGER,
    "ageMinimum" DECIMAL(8,3),
    "ageMaximum" DECIMAL(8,3),
    "ageUnit" TEXT,
    "lowerLimit" DECIMAL(18,8),
    "upperLimit" DECIMAL(18,8),
    "criticalLow" DECIMAL(18,8),
    "criticalHigh" DECIMAL(18,8),
    "notes" TEXT,
    "effectiveAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LaboratoryReferenceRange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryReferenceEvidence" (
    "id" TEXT NOT NULL,
    "referenceRangeId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryReferenceEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaboratoryUnitConversion" (
    "id" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "fromUnitId" TEXT NOT NULL,
    "toUnitId" TEXT NOT NULL,
    "multiplier" DECIMAL(24,12) NOT NULL,
    "offset" DECIMAL(24,12) NOT NULL DEFAULT 0,
    "conditions" JSONB,
    "sourceVersionId" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LaboratoryUnitConversion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalCalculator" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" "CalculatorCategory" NOT NULL DEFAULT 'OTHER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalCalculator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalCalculatorVersion" (
    "id" TEXT NOT NULL,
    "calculatorId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "formulaSpec" JSONB NOT NULL,
    "clinicalPurpose" TEXT,
    "warnings" TEXT,
    "limitations" TEXT,
    "exclusions" TEXT,
    "effectiveAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalCalculatorVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorInputDefinition" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "valueType" "CalculatorValueType" NOT NULL DEFAULT 'NUMBER',
    "unitId" TEXT,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "defaultValue" JSONB,
    "minimumValue" DECIMAL(24,8),
    "maximumValue" DECIMAL(24,8),
    "allowedValues" JSONB,
    "validationRules" JSONB,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CalculatorInputDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorOutputDefinition" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "valueType" "CalculatorValueType" NOT NULL DEFAULT 'NUMBER',
    "unitId" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "interpretation" TEXT,

    CONSTRAINT "CalculatorOutputDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorInterpretationBand" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "outputId" TEXT,
    "code" TEXT NOT NULL,
    "lowerInclusive" DECIMAL(24,8),
    "upperExclusive" DECIMAL(24,8),
    "label" TEXT NOT NULL,
    "interpretation" TEXT,
    "warning" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CalculatorInterpretationBand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorTestCase" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "inputs" JSONB NOT NULL,
    "expectedOutput" JSONB NOT NULL,
    "tolerances" JSONB,
    "isBoundaryCase" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CalculatorTestCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalculatorVersionEvidence" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CalculatorVersionEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalGuideline" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "topicCode" TEXT,
    "topicSystem" TEXT,
    "countryCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalGuideline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalGuidelineVersion" (
    "id" TEXT NOT NULL,
    "guidelineId" TEXT NOT NULL,
    "sourceVersionId" TEXT,
    "version" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "effectiveAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "reviewedAt" TIMESTAMP(3),
    "sourceUrl" TEXT,
    "checksum" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalGuidelineVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuidelineRecommendation" (
    "id" TEXT NOT NULL,
    "guidelineVersionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "strength" "GuidelineRecommendationStrength" NOT NULL DEFAULT 'NOT_RATED',
    "evidenceGrade" TEXT,
    "population" JSONB,
    "exceptions" TEXT,
    "reviewStatus" "KnowledgeReviewStatus" NOT NULL DEFAULT 'IMPORTED',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuidelineRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuidelineRecommendationEvidence" (
    "id" TEXT NOT NULL,
    "recommendationId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "relation" "ClinicalEvidenceRelation" NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuidelineRecommendationEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MedicalSource_key_key" ON "MedicalSource"("key");

-- CreateIndex
CREATE INDEX "MedicalSource_kind_verificationStatus_idx" ON "MedicalSource"("kind", "verificationStatus");

-- CreateIndex
CREATE INDEX "MedicalSource_countryCode_kind_idx" ON "MedicalSource"("countryCode", "kind");

-- CreateIndex
CREATE INDEX "MedicalSourceLicense_commercialUse_redistribution_idx" ON "MedicalSourceLicense"("commercialUse", "redistribution");

-- CreateIndex
CREATE UNIQUE INDEX "MedicalSourceLicense_sourceId_identifier_key" ON "MedicalSourceLicense"("sourceId", "identifier");

-- CreateIndex
CREATE INDEX "MedicalSourceVersion_sourceId_status_releaseDate_idx" ON "MedicalSourceVersion"("sourceId", "status", "releaseDate");

-- CreateIndex
CREATE UNIQUE INDEX "MedicalSourceVersion_sourceId_version_key" ON "MedicalSourceVersion"("sourceId", "version");

-- CreateIndex
CREATE INDEX "SourceRecordIdentifier_entityType_entityId_idx" ON "SourceRecordIdentifier"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "SourceRecordIdentifier_sourceVersionId_entityType_idx" ON "SourceRecordIdentifier"("sourceVersionId", "entityType");

-- CreateIndex
CREATE UNIQUE INDEX "SourceRecordIdentifier_sourceId_entityType_externalId_key" ON "SourceRecordIdentifier"("sourceId", "entityType", "externalId");

-- CreateIndex
CREATE INDEX "ClinicalEvidenceRecord_type_reviewStatus_publishedAt_idx" ON "ClinicalEvidenceRecord"("type", "reviewStatus", "publishedAt");

-- CreateIndex
CREATE INDEX "ClinicalEvidenceRecord_sourceVersionId_idx" ON "ClinicalEvidenceRecord"("sourceVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalEvidenceRecord_sourceId_externalId_key" ON "ClinicalEvidenceRecord"("sourceId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalEvidenceRecord_doi_key" ON "ClinicalEvidenceRecord"("doi");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalEvidenceRecord_pmid_key" ON "ClinicalEvidenceRecord"("pmid");

-- CreateIndex
CREATE INDEX "ClinicalEvidenceLink_entityType_entityId_idx" ON "ClinicalEvidenceLink"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalEvidenceLink_evidenceId_entityType_entityId_relatio_key" ON "ClinicalEvidenceLink"("evidenceId", "entityType", "entityId", "relation");

-- CreateIndex
CREATE INDEX "ClinicalReviewHistory_entityType_entityId_reviewedAt_idx" ON "ClinicalReviewHistory"("entityType", "entityId", "reviewedAt");

-- CreateIndex
CREATE INDEX "ClinicalReviewHistory_reviewerId_reviewedAt_idx" ON "ClinicalReviewHistory"("reviewerId", "reviewedAt");

-- CreateIndex
CREATE INDEX "ClinicalSourceDocument_sourceId_documentType_effectiveAt_idx" ON "ClinicalSourceDocument"("sourceId", "documentType", "effectiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalSourceDocument_sourceId_externalId_key" ON "ClinicalSourceDocument"("sourceId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalImportBatch_idempotencyKey_key" ON "ClinicalImportBatch"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ClinicalImportBatch_sourceVersionId_status_queuedAt_idx" ON "ClinicalImportBatch"("sourceVersionId", "status", "queuedAt");

-- CreateIndex
CREATE INDEX "ClinicalImportBatch_createdById_queuedAt_idx" ON "ClinicalImportBatch"("createdById", "queuedAt");

-- CreateIndex
CREATE INDEX "ClinicalImportError_batchId_severity_createdAt_idx" ON "ClinicalImportError"("batchId", "severity", "createdAt");

-- CreateIndex
CREATE INDEX "ClinicalImportError_entityType_externalRecordId_idx" ON "ClinicalImportError"("entityType", "externalRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "ActiveIngredient_normalizedName_key" ON "ActiveIngredient"("normalizedName");

-- CreateIndex
CREATE INDEX "ActiveIngredient_canonicalName_idx" ON "ActiveIngredient"("canonicalName");

-- CreateIndex
CREATE INDEX "ActiveIngredient_reviewStatus_ingredientType_idx" ON "ActiveIngredient"("reviewStatus", "ingredientType");

-- CreateIndex
CREATE INDEX "ActiveIngredientSynonym_normalizedName_idx" ON "ActiveIngredientSynonym"("normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "ActiveIngredientSynonym_ingredientId_normalizedName_languag_key" ON "ActiveIngredientSynonym"("ingredientId", "normalizedName", "language");

-- CreateIndex
CREATE UNIQUE INDEX "DrugManufacturer_normalizedName_key" ON "DrugManufacturer"("normalizedName");

-- CreateIndex
CREATE INDEX "DrugManufacturer_name_idx" ON "DrugManufacturer"("name");

-- CreateIndex
CREATE UNIQUE INDEX "DrugBrand_normalizedName_key" ON "DrugBrand"("normalizedName");

-- CreateIndex
CREATE INDEX "DrugBrand_name_countryCode_idx" ON "DrugBrand"("name", "countryCode");

-- CreateIndex
CREATE UNIQUE INDEX "DrugDosageForm_code_key" ON "DrugDosageForm"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DrugRoute_code_key" ON "DrugRoute"("code");

-- CreateIndex
CREATE INDEX "DrugProduct_normalizedName_countryCode_idx" ON "DrugProduct"("normalizedName", "countryCode");

-- CreateIndex
CREATE INDEX "DrugProduct_kind_reviewStatus_idx" ON "DrugProduct"("kind", "reviewStatus");

-- CreateIndex
CREATE INDEX "DrugProduct_manufacturerId_brandId_idx" ON "DrugProduct"("manufacturerId", "brandId");

-- CreateIndex
CREATE INDEX "DrugProductIngredient_ingredientId_idx" ON "DrugProductIngredient"("ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "DrugProductIngredient_productId_ingredientId_key" ON "DrugProductIngredient"("productId", "ingredientId");

-- CreateIndex
CREATE INDEX "DrugClassification_system_parentId_level_idx" ON "DrugClassification"("system", "parentId", "level");

-- CreateIndex
CREATE UNIQUE INDEX "DrugClassification_system_code_sourceVersionId_key" ON "DrugClassification"("system", "code", "sourceVersionId");

-- CreateIndex
CREATE INDEX "DrugProductClassification_classificationId_idx" ON "DrugProductClassification"("classificationId");

-- CreateIndex
CREATE UNIQUE INDEX "DrugProductClassification_productId_classificationId_key" ON "DrugProductClassification"("productId", "classificationId");

-- CreateIndex
CREATE INDEX "LocalMarketProduct_countryCode_regulatoryStatus_availabilit_idx" ON "LocalMarketProduct"("countryCode", "regulatoryStatus", "availabilityStatus");

-- CreateIndex
CREATE INDEX "LocalMarketProduct_productId_countryCode_idx" ON "LocalMarketProduct"("productId", "countryCode");

-- CreateIndex
CREATE UNIQUE INDEX "LocalMarketProduct_countryCode_registrationAuthority_regist_key" ON "LocalMarketProduct"("countryCode", "registrationAuthority", "registrationNumber");

-- CreateIndex
CREATE INDEX "LocalProductPrice_localMarketProductId_observedAt_idx" ON "LocalProductPrice"("localMarketProductId", "observedAt");

-- CreateIndex
CREATE INDEX "LocalProductPrice_currencyCode_observedAt_idx" ON "LocalProductPrice"("currencyCode", "observedAt");

-- CreateIndex
CREATE INDEX "DrugInteraction_severity_reviewStatus_idx" ON "DrugInteraction"("severity", "reviewStatus");

-- CreateIndex
CREATE INDEX "DrugInteraction_ingredientAId_reviewStatus_idx" ON "DrugInteraction"("ingredientAId", "reviewStatus");

-- CreateIndex
CREATE INDEX "DrugInteraction_ingredientBId_reviewStatus_idx" ON "DrugInteraction"("ingredientBId", "reviewStatus");

-- CreateIndex
CREATE UNIQUE INDEX "DrugInteraction_ingredientAId_ingredientBId_key" ON "DrugInteraction"("ingredientAId", "ingredientBId");

-- CreateIndex
CREATE INDEX "DrugInteractionEvidence_evidenceId_relation_idx" ON "DrugInteractionEvidence"("evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "DrugInteractionEvidence_interactionId_evidenceId_relation_key" ON "DrugInteractionEvidence"("interactionId", "evidenceId", "relation");

-- CreateIndex
CREATE INDEX "DrugSafetyRule_ingredientId_ruleType_reviewStatus_idx" ON "DrugSafetyRule"("ingredientId", "ruleType", "reviewStatus");

-- CreateIndex
CREATE INDEX "DrugSafetyRule_productId_ruleType_reviewStatus_idx" ON "DrugSafetyRule"("productId", "ruleType", "reviewStatus");

-- CreateIndex
CREATE INDEX "DrugSafetyRule_conditionSystem_conditionCode_idx" ON "DrugSafetyRule"("conditionSystem", "conditionCode");

-- CreateIndex
CREATE INDEX "DrugSafetyRuleEvidence_evidenceId_relation_idx" ON "DrugSafetyRuleEvidence"("evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "DrugSafetyRuleEvidence_ruleId_evidenceId_relation_key" ON "DrugSafetyRuleEvidence"("ruleId", "evidenceId", "relation");

-- CreateIndex
CREATE INDEX "AllergyCrossReactivity_reviewStatus_idx" ON "AllergyCrossReactivity"("reviewStatus");

-- CreateIndex
CREATE UNIQUE INDEX "AllergyCrossReactivity_ingredientAId_ingredientBId_key" ON "AllergyCrossReactivity"("ingredientAId", "ingredientBId");

-- CreateIndex
CREATE INDEX "AllergyCrossReactivityEvidence_evidenceId_relation_idx" ON "AllergyCrossReactivityEvidence"("evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "AllergyCrossReactivityEvidence_crossReactivityId_evidenceId_key" ON "AllergyCrossReactivityEvidence"("crossReactivityId", "evidenceId", "relation");

-- CreateIndex
CREATE INDEX "DoseGuideline_ingredientId_indicationSystem_indicationCode__idx" ON "DoseGuideline"("ingredientId", "indicationSystem", "indicationCode", "reviewStatus");

-- CreateIndex
CREATE INDEX "DoseGuideline_productId_indicationSystem_indicationCode_rev_idx" ON "DoseGuideline"("productId", "indicationSystem", "indicationCode", "reviewStatus");

-- CreateIndex
CREATE INDEX "DoseGuideline_sourceVersionId_reviewStatus_idx" ON "DoseGuideline"("sourceVersionId", "reviewStatus");

-- CreateIndex
CREATE INDEX "DoseAdjustment_guidelineId_organ_reviewStatus_idx" ON "DoseAdjustment"("guidelineId", "organ", "reviewStatus");

-- CreateIndex
CREATE INDEX "DoseAdjustment_conditionSystem_conditionCode_idx" ON "DoseAdjustment"("conditionSystem", "conditionCode");

-- CreateIndex
CREATE INDEX "DoseGuidelineEvidence_evidenceId_relation_idx" ON "DoseGuidelineEvidence"("evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "DoseGuidelineEvidence_guidelineId_evidenceId_relation_key" ON "DoseGuidelineEvidence"("guidelineId", "evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalUnit_code_key" ON "ClinicalUnit"("code");

-- CreateIndex
CREATE INDEX "ClinicalUnit_normalizedName_system_idx" ON "ClinicalUnit"("normalizedName", "system");

-- CreateIndex
CREATE INDEX "ClinicalUnit_dimension_idx" ON "ClinicalUnit"("dimension");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryTest_code_key" ON "LaboratoryTest"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryTest_normalizedName_key" ON "LaboratoryTest"("normalizedName");

-- CreateIndex
CREATE INDEX "LaboratoryTest_category_reviewStatus_idx" ON "LaboratoryTest"("category", "reviewStatus");

-- CreateIndex
CREATE INDEX "LaboratoryTest_loincCode_idx" ON "LaboratoryTest"("loincCode");

-- CreateIndex
CREATE INDEX "LaboratoryTestSynonym_normalizedName_idx" ON "LaboratoryTestSynonym"("normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryTestSynonym_testId_normalizedName_language_key" ON "LaboratoryTestSynonym"("testId", "normalizedName", "language");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratorySpecimen_code_key" ON "LaboratorySpecimen"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryTestSpecimen_testId_specimenId_key" ON "LaboratoryTestSpecimen"("testId", "specimenId");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryMethod_code_key" ON "LaboratoryMethod"("code");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryTestMethod_testId_methodId_key" ON "LaboratoryTestMethod"("testId", "methodId");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryTestUnit_testId_unitId_key" ON "LaboratoryTestUnit"("testId", "unitId");

-- CreateIndex
CREATE INDEX "LaboratoryReferenceRange_testId_reviewStatus_effectiveAt_idx" ON "LaboratoryReferenceRange"("testId", "reviewStatus", "effectiveAt");

-- CreateIndex
CREATE INDEX "LaboratoryReferenceRange_organizationId_testId_methodId_spe_idx" ON "LaboratoryReferenceRange"("organizationId", "testId", "methodId", "specimenId");

-- CreateIndex
CREATE INDEX "LaboratoryReferenceRange_sex_pregnancyTrimester_ageMinimum__idx" ON "LaboratoryReferenceRange"("sex", "pregnancyTrimester", "ageMinimum", "ageMaximum");

-- CreateIndex
CREATE INDEX "LaboratoryReferenceEvidence_evidenceId_relation_idx" ON "LaboratoryReferenceEvidence"("evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryReferenceEvidence_referenceRangeId_evidenceId_rel_key" ON "LaboratoryReferenceEvidence"("referenceRangeId", "evidenceId", "relation");

-- CreateIndex
CREATE INDEX "LaboratoryUnitConversion_testId_reviewStatus_idx" ON "LaboratoryUnitConversion"("testId", "reviewStatus");

-- CreateIndex
CREATE UNIQUE INDEX "LaboratoryUnitConversion_testId_fromUnitId_toUnitId_sourceV_key" ON "LaboratoryUnitConversion"("testId", "fromUnitId", "toUnitId", "sourceVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalCalculator_code_key" ON "ClinicalCalculator"("code");

-- CreateIndex
CREATE INDEX "ClinicalCalculator_category_idx" ON "ClinicalCalculator"("category");

-- CreateIndex
CREATE INDEX "ClinicalCalculatorVersion_reviewStatus_effectiveAt_idx" ON "ClinicalCalculatorVersion"("reviewStatus", "effectiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalCalculatorVersion_calculatorId_version_key" ON "ClinicalCalculatorVersion"("calculatorId", "version");

-- CreateIndex
CREATE INDEX "CalculatorInputDefinition_versionId_displayOrder_idx" ON "CalculatorInputDefinition"("versionId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorInputDefinition_versionId_code_key" ON "CalculatorInputDefinition"("versionId", "code");

-- CreateIndex
CREATE INDEX "CalculatorOutputDefinition_versionId_displayOrder_idx" ON "CalculatorOutputDefinition"("versionId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorOutputDefinition_versionId_code_key" ON "CalculatorOutputDefinition"("versionId", "code");

-- CreateIndex
CREATE INDEX "CalculatorInterpretationBand_outputId_displayOrder_idx" ON "CalculatorInterpretationBand"("outputId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorInterpretationBand_versionId_code_key" ON "CalculatorInterpretationBand"("versionId", "code");

-- CreateIndex
CREATE INDEX "CalculatorTestCase_versionId_isBoundaryCase_idx" ON "CalculatorTestCase"("versionId", "isBoundaryCase");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorTestCase_versionId_key_key" ON "CalculatorTestCase"("versionId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "CalculatorVersionEvidence_versionId_evidenceId_relation_key" ON "CalculatorVersionEvidence"("versionId", "evidenceId", "relation");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalGuideline_code_key" ON "ClinicalGuideline"("code");

-- CreateIndex
CREATE INDEX "ClinicalGuideline_topicSystem_topicCode_countryCode_idx" ON "ClinicalGuideline"("topicSystem", "topicCode", "countryCode");

-- CreateIndex
CREATE INDEX "ClinicalGuidelineVersion_reviewStatus_effectiveAt_idx" ON "ClinicalGuidelineVersion"("reviewStatus", "effectiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalGuidelineVersion_guidelineId_version_key" ON "ClinicalGuidelineVersion"("guidelineId", "version");

-- CreateIndex
CREATE INDEX "GuidelineRecommendation_guidelineVersionId_reviewStatus_dis_idx" ON "GuidelineRecommendation"("guidelineVersionId", "reviewStatus", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "GuidelineRecommendation_guidelineVersionId_code_key" ON "GuidelineRecommendation"("guidelineVersionId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "GuidelineRecommendationEvidence_recommendationId_evidenceId_key" ON "GuidelineRecommendationEvidence"("recommendationId", "evidenceId", "relation");

-- CreateIndex
CREATE INDEX "ClinicalCalculation_knowledgeVersionId_idx" ON "ClinicalCalculation"("knowledgeVersionId");

-- AddForeignKey
ALTER TABLE "ClinicalCalculation" ADD CONSTRAINT "ClinicalCalculation_knowledgeVersionId_fkey" FOREIGN KEY ("knowledgeVersionId") REFERENCES "ClinicalCalculatorVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalSource" ADD CONSTRAINT "MedicalSource_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalSourceLicense" ADD CONSTRAINT "MedicalSourceLicense_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalSourceLicense" ADD CONSTRAINT "MedicalSourceLicense_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalSourceVersion" ADD CONSTRAINT "MedicalSourceVersion_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicalSourceVersion" ADD CONSTRAINT "MedicalSourceVersion_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "MedicalSourceLicense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceRecordIdentifier" ADD CONSTRAINT "SourceRecordIdentifier_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceRecordIdentifier" ADD CONSTRAINT "SourceRecordIdentifier_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalEvidenceRecord" ADD CONSTRAINT "ClinicalEvidenceRecord_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalEvidenceRecord" ADD CONSTRAINT "ClinicalEvidenceRecord_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalEvidenceRecord" ADD CONSTRAINT "ClinicalEvidenceRecord_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "MedicalSourceLicense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalEvidenceLink" ADD CONSTRAINT "ClinicalEvidenceLink_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalReviewHistory" ADD CONSTRAINT "ClinicalReviewHistory_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSourceDocument" ADD CONSTRAINT "ClinicalSourceDocument_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSourceDocument" ADD CONSTRAINT "ClinicalSourceDocument_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSourceDocument" ADD CONSTRAINT "ClinicalSourceDocument_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "MedicalSourceLicense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSourceDocument" ADD CONSTRAINT "ClinicalSourceDocument_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalImportBatch" ADD CONSTRAINT "ClinicalImportBatch_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalImportBatch" ADD CONSTRAINT "ClinicalImportBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalImportError" ADD CONSTRAINT "ClinicalImportError_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ClinicalImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiveIngredientSynonym" ADD CONSTRAINT "ActiveIngredientSynonym_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ActiveIngredient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActiveIngredientSynonym" ADD CONSTRAINT "ActiveIngredientSynonym_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugBrand" ADD CONSTRAINT "DrugBrand_manufacturerId_fkey" FOREIGN KEY ("manufacturerId") REFERENCES "DrugManufacturer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProduct" ADD CONSTRAINT "DrugProduct_dosageFormId_fkey" FOREIGN KEY ("dosageFormId") REFERENCES "DrugDosageForm"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProduct" ADD CONSTRAINT "DrugProduct_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "DrugRoute"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProduct" ADD CONSTRAINT "DrugProduct_manufacturerId_fkey" FOREIGN KEY ("manufacturerId") REFERENCES "DrugManufacturer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProduct" ADD CONSTRAINT "DrugProduct_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "DrugBrand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProductIngredient" ADD CONSTRAINT "DrugProductIngredient_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DrugProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProductIngredient" ADD CONSTRAINT "DrugProductIngredient_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ActiveIngredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProductIngredient" ADD CONSTRAINT "DrugProductIngredient_strengthUnitId_fkey" FOREIGN KEY ("strengthUnitId") REFERENCES "ClinicalUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProductIngredient" ADD CONSTRAINT "DrugProductIngredient_basisUnitId_fkey" FOREIGN KEY ("basisUnitId") REFERENCES "ClinicalUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugClassification" ADD CONSTRAINT "DrugClassification_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugClassification" ADD CONSTRAINT "DrugClassification_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "DrugClassification"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProductClassification" ADD CONSTRAINT "DrugProductClassification_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DrugProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugProductClassification" ADD CONSTRAINT "DrugProductClassification_classificationId_fkey" FOREIGN KEY ("classificationId") REFERENCES "DrugClassification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalMarketProduct" ADD CONSTRAINT "LocalMarketProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DrugProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalMarketProduct" ADD CONSTRAINT "LocalMarketProduct_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalMarketProduct" ADD CONSTRAINT "LocalMarketProduct_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalMarketProduct" ADD CONSTRAINT "LocalMarketProduct_localManufacturerId_fkey" FOREIGN KEY ("localManufacturerId") REFERENCES "DrugManufacturer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalProductPrice" ADD CONSTRAINT "LocalProductPrice_localMarketProductId_fkey" FOREIGN KEY ("localMarketProductId") REFERENCES "LocalMarketProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalProductPrice" ADD CONSTRAINT "LocalProductPrice_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocalProductPrice" ADD CONSTRAINT "LocalProductPrice_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugInteraction" ADD CONSTRAINT "DrugInteraction_ingredientAId_fkey" FOREIGN KEY ("ingredientAId") REFERENCES "ActiveIngredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugInteraction" ADD CONSTRAINT "DrugInteraction_ingredientBId_fkey" FOREIGN KEY ("ingredientBId") REFERENCES "ActiveIngredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugInteractionEvidence" ADD CONSTRAINT "DrugInteractionEvidence_interactionId_fkey" FOREIGN KEY ("interactionId") REFERENCES "DrugInteraction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugInteractionEvidence" ADD CONSTRAINT "DrugInteractionEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugSafetyRule" ADD CONSTRAINT "DrugSafetyRule_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ActiveIngredient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugSafetyRule" ADD CONSTRAINT "DrugSafetyRule_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DrugProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugSafetyRuleEvidence" ADD CONSTRAINT "DrugSafetyRuleEvidence_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "DrugSafetyRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrugSafetyRuleEvidence" ADD CONSTRAINT "DrugSafetyRuleEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllergyCrossReactivity" ADD CONSTRAINT "AllergyCrossReactivity_ingredientAId_fkey" FOREIGN KEY ("ingredientAId") REFERENCES "ActiveIngredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllergyCrossReactivity" ADD CONSTRAINT "AllergyCrossReactivity_ingredientBId_fkey" FOREIGN KEY ("ingredientBId") REFERENCES "ActiveIngredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllergyCrossReactivityEvidence" ADD CONSTRAINT "AllergyCrossReactivityEvidence_crossReactivityId_fkey" FOREIGN KEY ("crossReactivityId") REFERENCES "AllergyCrossReactivity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllergyCrossReactivityEvidence" ADD CONSTRAINT "AllergyCrossReactivityEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuideline" ADD CONSTRAINT "DoseGuideline_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "ActiveIngredient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuideline" ADD CONSTRAINT "DoseGuideline_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DrugProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuideline" ADD CONSTRAINT "DoseGuideline_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuideline" ADD CONSTRAINT "DoseGuideline_routeId_fkey" FOREIGN KEY ("routeId") REFERENCES "DrugRoute"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuideline" ADD CONSTRAINT "DoseGuideline_doseUnitId_fkey" FOREIGN KEY ("doseUnitId") REFERENCES "ClinicalUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuideline" ADD CONSTRAINT "DoseGuideline_maximumDailyUnitId_fkey" FOREIGN KEY ("maximumDailyUnitId") REFERENCES "ClinicalUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseAdjustment" ADD CONSTRAINT "DoseAdjustment_guidelineId_fkey" FOREIGN KEY ("guidelineId") REFERENCES "DoseGuideline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuidelineEvidence" ADD CONSTRAINT "DoseGuidelineEvidence_guidelineId_fkey" FOREIGN KEY ("guidelineId") REFERENCES "DoseGuideline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoseGuidelineEvidence" ADD CONSTRAINT "DoseGuidelineEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestSynonym" ADD CONSTRAINT "LaboratoryTestSynonym_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LaboratoryTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestSynonym" ADD CONSTRAINT "LaboratoryTestSynonym_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MedicalSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestSpecimen" ADD CONSTRAINT "LaboratoryTestSpecimen_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LaboratoryTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestSpecimen" ADD CONSTRAINT "LaboratoryTestSpecimen_specimenId_fkey" FOREIGN KEY ("specimenId") REFERENCES "LaboratorySpecimen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestMethod" ADD CONSTRAINT "LaboratoryTestMethod_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LaboratoryTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestMethod" ADD CONSTRAINT "LaboratoryTestMethod_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "LaboratoryMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestUnit" ADD CONSTRAINT "LaboratoryTestUnit_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LaboratoryTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryTestUnit" ADD CONSTRAINT "LaboratoryTestUnit_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ClinicalUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceRange" ADD CONSTRAINT "LaboratoryReferenceRange_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LaboratoryTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceRange" ADD CONSTRAINT "LaboratoryReferenceRange_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ClinicalUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceRange" ADD CONSTRAINT "LaboratoryReferenceRange_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceRange" ADD CONSTRAINT "LaboratoryReferenceRange_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceRange" ADD CONSTRAINT "LaboratoryReferenceRange_specimenId_fkey" FOREIGN KEY ("specimenId") REFERENCES "LaboratorySpecimen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceRange" ADD CONSTRAINT "LaboratoryReferenceRange_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "LaboratoryMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceEvidence" ADD CONSTRAINT "LaboratoryReferenceEvidence_referenceRangeId_fkey" FOREIGN KEY ("referenceRangeId") REFERENCES "LaboratoryReferenceRange"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryReferenceEvidence" ADD CONSTRAINT "LaboratoryReferenceEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryUnitConversion" ADD CONSTRAINT "LaboratoryUnitConversion_testId_fkey" FOREIGN KEY ("testId") REFERENCES "LaboratoryTest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryUnitConversion" ADD CONSTRAINT "LaboratoryUnitConversion_fromUnitId_fkey" FOREIGN KEY ("fromUnitId") REFERENCES "ClinicalUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryUnitConversion" ADD CONSTRAINT "LaboratoryUnitConversion_toUnitId_fkey" FOREIGN KEY ("toUnitId") REFERENCES "ClinicalUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaboratoryUnitConversion" ADD CONSTRAINT "LaboratoryUnitConversion_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCalculatorVersion" ADD CONSTRAINT "ClinicalCalculatorVersion_calculatorId_fkey" FOREIGN KEY ("calculatorId") REFERENCES "ClinicalCalculator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorInputDefinition" ADD CONSTRAINT "CalculatorInputDefinition_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ClinicalCalculatorVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorInputDefinition" ADD CONSTRAINT "CalculatorInputDefinition_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ClinicalUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorOutputDefinition" ADD CONSTRAINT "CalculatorOutputDefinition_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ClinicalCalculatorVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorOutputDefinition" ADD CONSTRAINT "CalculatorOutputDefinition_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ClinicalUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorInterpretationBand" ADD CONSTRAINT "CalculatorInterpretationBand_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ClinicalCalculatorVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorInterpretationBand" ADD CONSTRAINT "CalculatorInterpretationBand_outputId_fkey" FOREIGN KEY ("outputId") REFERENCES "CalculatorOutputDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorTestCase" ADD CONSTRAINT "CalculatorTestCase_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ClinicalCalculatorVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorVersionEvidence" ADD CONSTRAINT "CalculatorVersionEvidence_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ClinicalCalculatorVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalculatorVersionEvidence" ADD CONSTRAINT "CalculatorVersionEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalGuidelineVersion" ADD CONSTRAINT "ClinicalGuidelineVersion_guidelineId_fkey" FOREIGN KEY ("guidelineId") REFERENCES "ClinicalGuideline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalGuidelineVersion" ADD CONSTRAINT "ClinicalGuidelineVersion_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "MedicalSourceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuidelineRecommendation" ADD CONSTRAINT "GuidelineRecommendation_guidelineVersionId_fkey" FOREIGN KEY ("guidelineVersionId") REFERENCES "ClinicalGuidelineVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuidelineRecommendationEvidence" ADD CONSTRAINT "GuidelineRecommendationEvidence_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "GuidelineRecommendation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuidelineRecommendationEvidence" ADD CONSTRAINT "GuidelineRecommendationEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "ClinicalEvidenceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Clinical integrity constraints not expressible in the current Prisma schema.
-- Pair ordering is lexical over opaque IDs; importers must sort both concepts
-- before writing so A+B and B+A cannot be represented as separate pairs.
ALTER TABLE "DrugInteraction"
  ADD CONSTRAINT "DrugInteraction_pair_order_check" CHECK ("ingredientAId" < "ingredientBId");

ALTER TABLE "AllergyCrossReactivity"
  ADD CONSTRAINT "AllergyCrossReactivity_pair_order_check" CHECK ("ingredientAId" < "ingredientBId");

ALTER TABLE "DrugSafetyRule"
  ADD CONSTRAINT "DrugSafetyRule_exactly_one_subject_check"
  CHECK (("ingredientId" IS NOT NULL)::INTEGER + ("productId" IS NOT NULL)::INTEGER = 1);

ALTER TABLE "DoseGuideline"
  ADD CONSTRAINT "DoseGuideline_exactly_one_subject_check"
  CHECK (("ingredientId" IS NOT NULL)::INTEGER + ("productId" IS NOT NULL)::INTEGER = 1),
  ADD CONSTRAINT "DoseGuideline_dose_range_check"
  CHECK ("doseMinimum" IS NULL OR "doseMaximum" IS NULL OR "doseMinimum" <= "doseMaximum"),
  ADD CONSTRAINT "DoseGuideline_age_range_check"
  CHECK ("minimumAge" IS NULL OR "maximumAge" IS NULL OR "minimumAge" <= "maximumAge"),
  ADD CONSTRAINT "DoseGuideline_weight_range_check"
  CHECK ("minimumWeightKg" IS NULL OR "maximumWeightKg" IS NULL OR "minimumWeightKg" <= "maximumWeightKg"),
  ADD CONSTRAINT "DoseGuideline_duration_range_check"
  CHECK ("durationMinimumDays" IS NULL OR "durationMaximumDays" IS NULL OR "durationMinimumDays" <= "durationMaximumDays");

ALTER TABLE "DrugProductIngredient"
  ADD CONSTRAINT "DrugProductIngredient_strength_positive_check"
  CHECK ("strengthValue" IS NULL OR "strengthValue" > 0),
  ADD CONSTRAINT "DrugProductIngredient_basis_positive_check"
  CHECK ("basisValue" IS NULL OR "basisValue" > 0);

ALTER TABLE "LaboratoryReferenceRange"
  ADD CONSTRAINT "LaboratoryReferenceRange_limits_order_check"
  CHECK ("lowerLimit" IS NULL OR "upperLimit" IS NULL OR "lowerLimit" <= "upperLimit"),
  ADD CONSTRAINT "LaboratoryReferenceRange_critical_order_check"
  CHECK ("criticalLow" IS NULL OR "criticalHigh" IS NULL OR "criticalLow" <= "criticalHigh"),
  ADD CONSTRAINT "LaboratoryReferenceRange_age_order_check"
  CHECK ("ageMinimum" IS NULL OR "ageMaximum" IS NULL OR "ageMinimum" <= "ageMaximum"),
  ADD CONSTRAINT "LaboratoryReferenceRange_trimester_check"
  CHECK ("pregnancyTrimester" IS NULL OR "pregnancyTrimester" BETWEEN 1 AND 3);

ALTER TABLE "LaboratoryUnitConversion"
  ADD CONSTRAINT "LaboratoryUnitConversion_distinct_units_check" CHECK ("fromUnitId" <> "toUnitId"),
  ADD CONSTRAINT "LaboratoryUnitConversion_positive_multiplier_check" CHECK ("multiplier" > 0);

ALTER TABLE "CalculatorInterpretationBand"
  ADD CONSTRAINT "CalculatorInterpretationBand_limits_order_check"
  CHECK ("lowerInclusive" IS NULL OR "upperExclusive" IS NULL OR "lowerInclusive" < "upperExclusive");
