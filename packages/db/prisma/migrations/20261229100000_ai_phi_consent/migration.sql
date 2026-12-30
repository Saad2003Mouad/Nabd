-- Additive: server-recorded explicit consent before any authenticated AI
-- surface may send PHI to an external model provider.

CREATE TYPE "AiPhiConsentScope" AS ENUM ('CHAT', 'DOCUMENTATION');

CREATE TYPE "AiPhiConsentStatus" AS ENUM ('ACTIVE', 'REVOKED');

CREATE TABLE "AiPhiConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scope" "AiPhiConsentScope" NOT NULL,
    "status" "AiPhiConsentStatus" NOT NULL DEFAULT 'ACTIVE',
    "consentVersion" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiPhiConsent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiPhiConsent_userId_scope_status_expiresAt_idx" ON "AiPhiConsent"("userId", "scope", "status", "expiresAt");

ALTER TABLE "AiPhiConsent"
  ADD CONSTRAINT "AiPhiConsent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
