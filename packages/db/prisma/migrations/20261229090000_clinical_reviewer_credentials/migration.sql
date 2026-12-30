-- Additive: verified clinician/pharmacist credentials for clinical knowledge
-- approval. Administrative platform roles cannot approve clinical knowledge
-- without an eligible credential recorded here.

CREATE TYPE "ClinicalReviewerCredentialType" AS ENUM ('PHYSICIAN', 'PHARMACIST');

CREATE TYPE "ClinicalReviewerCredentialStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'REVOKED', 'EXPIRED');

CREATE TABLE "ClinicalReviewerCredential" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "credentialType" "ClinicalReviewerCredentialType" NOT NULL,
    "status" "ClinicalReviewerCredentialStatus" NOT NULL DEFAULT 'PENDING',
    "licenseNumber" TEXT NOT NULL,
    "issuingAuthority" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'YE',
    "specialty" TEXT,
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalReviewerCredential_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClinicalReviewerCredential_userId_status_expiresAt_idx" ON "ClinicalReviewerCredential"("userId", "status", "expiresAt");
CREATE INDEX "ClinicalReviewerCredential_credentialType_status_expiresAt_idx" ON "ClinicalReviewerCredential"("credentialType", "status", "expiresAt");
CREATE INDEX "ClinicalReviewerCredential_verifiedById_idx" ON "ClinicalReviewerCredential"("verifiedById");

ALTER TABLE "ClinicalReviewerCredential"
  ADD CONSTRAINT "ClinicalReviewerCredential_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ClinicalReviewerCredential"
  ADD CONSTRAINT "ClinicalReviewerCredential_verifiedById_fkey"
  FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Link review history entries to the credential that authorized approval.
-- Existing rows keep NULL and their hash chain remains valid because the
-- credential id is only included in the hash payload when present.
ALTER TABLE "ClinicalReviewHistory"
  ADD COLUMN "reviewerCredentialId" TEXT;

CREATE INDEX "ClinicalReviewHistory_reviewerCredentialId_idx" ON "ClinicalReviewHistory"("reviewerCredentialId");

ALTER TABLE "ClinicalReviewHistory"
  ADD CONSTRAINT "ClinicalReviewHistory_reviewerCredentialId_fkey"
  FOREIGN KEY ("reviewerCredentialId") REFERENCES "ClinicalReviewerCredential"("id") ON DELETE SET NULL ON UPDATE CASCADE;
