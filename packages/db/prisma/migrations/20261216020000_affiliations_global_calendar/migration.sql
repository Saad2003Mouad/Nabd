-- NABD: doctor–organization affiliations, onboarding, service authorization,
-- approved schedules, leave/time-off and global calendar support.

-- CreateEnum
CREATE TYPE "AffiliationStatus" AS ENUM ('REQUESTED', 'INVITED', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'REJECTED', 'ENDED');

-- CreateEnum
CREATE TYPE "LeaveStatus" AS ENUM ('APPROVED', 'CANCELLED');

-- Existing values are a subset of AffiliationStatus. New affiliations default to REQUESTED.
ALTER TABLE "DoctorOrganization" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "DoctorOrganization" ALTER COLUMN "status" TYPE "AffiliationStatus" USING ("status"::text::"AffiliationStatus");
ALTER TABLE "DoctorOrganization" ALTER COLUMN "status" SET DEFAULT 'REQUESTED';

-- Allow multiple independent affiliations per organization/branch instead of one per organization.
DROP INDEX IF EXISTS "DoctorOrganization_doctorProfileId_organizationId_key";

ALTER TABLE "DoctorOrganization"
  ADD COLUMN "travelBufferMinutes" INTEGER,
  ADD COLUMN "requestMessage" TEXT,
  ADD COLUMN "requestedById" TEXT,
  ADD COLUMN "doctorConsentedAt" TIMESTAMP(3),
  ADD COLUMN "organizationApprovedAt" TIMESTAMP(3),
  ADD COLUMN "respondedById" TEXT,
  ADD COLUMN "respondedAt" TIMESTAMP(3),
  ADD COLUMN "decisionNote" TEXT;

-- Legacy active links without a branch point at the organization's primary
-- branch, keeping them bookable now that every appointment requires a location.
UPDATE "DoctorOrganization" d
SET "branchId" = COALESCE(
  (SELECT b."id" FROM "OrganizationBranch" b
   WHERE b."organizationId" = d."organizationId" AND b."isActive" = true
   ORDER BY b."isPrimary" DESC, b."createdAt" ASC LIMIT 1),
  d."branchId"
)
WHERE d."branchId" IS NULL AND d."status" = 'ACTIVE';

UPDATE "DoctorOrganization"
SET
  "doctorConsentedAt" = COALESCE("doctorConsentedAt", "createdAt"),
  "organizationApprovedAt" = COALESCE("organizationApprovedAt", "updatedAt"),
  "respondedAt" = COALESCE("respondedAt", "updatedAt")
WHERE "status" = 'ACTIVE';

-- One live affiliation (request/invite/pending/active/suspended) per doctor, org and branch.
CREATE UNIQUE INDEX "DoctorOrganization_live_affiliation_key"
  ON "DoctorOrganization"("doctorProfileId", "organizationId", COALESCE("branchId", ''))
  WHERE "status" IN ('REQUESTED', 'INVITED', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED');
CREATE INDEX "DoctorOrganization_doctorProfileId_organizationId_branchId_idx"
  ON "DoctorOrganization"("doctorProfileId", "organizationId", "branchId");
CREATE INDEX "DoctorOrganization_doctorProfileId_status_idx"
  ON "DoctorOrganization"("doctorProfileId", "status");

-- Doctor travel buffer between different practice locations.
ALTER TABLE "DoctorProfile"
  ADD COLUMN "travelBufferMinutes" INTEGER NOT NULL DEFAULT 15;

-- Organization publishing state for public pages and booking: existing approved
-- organizations stay published; new organizations publish explicitly after approval.
ALTER TABLE "Organization"
  ADD COLUMN "isPublished" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publishedAt" TIMESTAMP(3);

UPDATE "Organization"
SET "isPublished" = true, "publishedAt" = COALESCE("approvedAt", "createdAt")
WHERE "status" = 'APPROVED';

-- Organization services can be active internally while closed for patient booking.
ALTER TABLE "OrganizationService"
  ADD COLUMN "isBookable" BOOLEAN NOT NULL DEFAULT true;

-- Doctor availability windows require organization approval before becoming bookable.
ALTER TABLE "DoctorAvailability"
  ADD COLUMN "isApproved" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "approvedById" TEXT,
  ADD COLUMN "approvedAt" TIMESTAMP(3);

UPDATE "DoctorAvailability"
SET "isApproved" = true, "approvedAt" = COALESCE("approvedAt", "createdAt")
WHERE "isActive" = true;

CREATE INDEX "DoctorAvailability_doctorProfileId_dayOfWeek_isActive_isApproved_idx"
  ON "DoctorAvailability"("doctorProfileId", "dayOfWeek", "isActive", "isApproved");

-- CreateTable
CREATE TABLE "DoctorOrganizationService" (
    "id" TEXT NOT NULL,
    "doctorOrganizationId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorOrganizationService_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DoctorOrganizationService_doctorOrganizationId_serviceId_key"
  ON "DoctorOrganizationService"("doctorOrganizationId", "serviceId");
CREATE INDEX "DoctorOrganizationService_serviceId_isActive_idx"
  ON "DoctorOrganizationService"("serviceId", "isActive");

ALTER TABLE "DoctorOrganizationService"
  ADD CONSTRAINT "DoctorOrganizationService_doctorOrganizationId_fkey"
  FOREIGN KEY ("doctorOrganizationId") REFERENCES "DoctorOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DoctorOrganizationService"
  ADD CONSTRAINT "DoctorOrganizationService_serviceId_fkey"
  FOREIGN KEY ("serviceId") REFERENCES "OrganizationService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill explicit doctor-service authorization for existing active affiliations.
INSERT INTO "DoctorOrganizationService" ("id", "doctorOrganizationId", "serviceId", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, d."id", s."id", true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "DoctorOrganization" d
JOIN "OrganizationService" s
  ON s."organizationId" = d."organizationId" AND s."isActive" = true
WHERE d."status" = 'ACTIVE'
ON CONFLICT ("doctorOrganizationId", "serviceId") DO NOTHING;

-- CreateTable
CREATE TABLE "DoctorLeave" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "organizationId" TEXT,
    "branchId" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'APPROVED',
    "reason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DoctorLeave_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DoctorLeave_doctorProfileId_status_startAt_endAt_idx"
  ON "DoctorLeave"("doctorProfileId", "status", "startAt", "endAt");

ALTER TABLE "DoctorLeave"
  ADD CONSTRAINT "DoctorLeave_doctorProfileId_fkey"
  FOREIGN KEY ("doctorProfileId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DoctorLeave"
  ADD CONSTRAINT "DoctorLeave_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DoctorLeave"
  ADD CONSTRAINT "DoctorLeave_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "OrganizationBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
