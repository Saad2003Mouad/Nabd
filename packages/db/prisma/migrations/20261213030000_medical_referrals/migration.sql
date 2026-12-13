CREATE TYPE "MedicalReferralStatus" AS ENUM (
  'AWAITING_PATIENT',
  'SENT',
  'ACCEPTED',
  'DECLINED',
  'COMPLETED',
  'CANCELLED',
  'WITHDRAWN'
);

CREATE TYPE "MedicalReferralPriority" AS ENUM ('ROUTINE', 'URGENT');

CREATE TABLE "MedicalReferral" (
  "id" TEXT NOT NULL,
  "patientProfileId" TEXT NOT NULL,
  "sourceOrganizationId" TEXT NOT NULL,
  "sourceDoctorProfileId" TEXT NOT NULL,
  "sourceEncounterId" TEXT,
  "encounterSnapshot" JSONB NOT NULL,
  "destinationOrganizationId" TEXT NOT NULL,
  "destinationDoctorProfileId" TEXT,
  "specialty" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "clinicalQuestion" TEXT,
  "priority" "MedicalReferralPriority" NOT NULL DEFAULT 'ROUTINE',
  "status" "MedicalReferralStatus" NOT NULL DEFAULT 'AWAITING_PATIENT',
  "patientApprovedAt" TIMESTAMP(3),
  "respondedAt" TIMESTAMP(3),
  "responseNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MedicalReferral_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MedicalReferralEvent" (
  "id" TEXT NOT NULL,
  "referralId" TEXT NOT NULL,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MedicalReferralEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MedicalReferral_patientProfileId_createdAt_idx" ON "MedicalReferral"("patientProfileId", "createdAt");
CREATE INDEX "MedicalReferral_sourceDoctorProfileId_status_createdAt_idx" ON "MedicalReferral"("sourceDoctorProfileId", "status", "createdAt");
CREATE INDEX "MedicalReferral_destinationOrganizationId_status_createdAt_idx" ON "MedicalReferral"("destinationOrganizationId", "status", "createdAt");
CREATE INDEX "MedicalReferralEvent_referralId_createdAt_idx" ON "MedicalReferralEvent"("referralId", "createdAt");

ALTER TABLE "MedicalReferral" ADD CONSTRAINT "MedicalReferral_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicalReferral" ADD CONSTRAINT "MedicalReferral_sourceOrganizationId_fkey" FOREIGN KEY ("sourceOrganizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MedicalReferral" ADD CONSTRAINT "MedicalReferral_sourceDoctorProfileId_fkey" FOREIGN KEY ("sourceDoctorProfileId") REFERENCES "DoctorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MedicalReferral" ADD CONSTRAINT "MedicalReferral_sourceEncounterId_fkey" FOREIGN KEY ("sourceEncounterId") REFERENCES "ClinicalEncounter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MedicalReferral" ADD CONSTRAINT "MedicalReferral_destinationOrganizationId_fkey" FOREIGN KEY ("destinationOrganizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MedicalReferral" ADD CONSTRAINT "MedicalReferral_destinationDoctorProfileId_fkey" FOREIGN KEY ("destinationDoctorProfileId") REFERENCES "DoctorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MedicalReferralEvent" ADD CONSTRAINT "MedicalReferralEvent_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "MedicalReferral"("id") ON DELETE CASCADE ON UPDATE CASCADE;
