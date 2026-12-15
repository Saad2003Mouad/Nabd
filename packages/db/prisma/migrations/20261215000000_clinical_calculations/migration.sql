-- CreateTable
CREATE TABLE "ClinicalCalculation" (
    "id" TEXT NOT NULL,
    "patientProfileId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "organizationPatientId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "encounterId" TEXT,
    "calculatorId" TEXT NOT NULL,
    "calculatorVersion" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "inputs" JSONB NOT NULL,
    "output" JSONB NOT NULL,
    "interpretation" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalCalculation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClinicalCalculation_patientProfileId_createdAt_idx" ON "ClinicalCalculation"("patientProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "ClinicalCalculation_organizationPatientId_createdAt_idx" ON "ClinicalCalculation"("organizationPatientId", "createdAt");

-- CreateIndex
CREATE INDEX "ClinicalCalculation_doctorProfileId_createdAt_idx" ON "ClinicalCalculation"("doctorProfileId", "createdAt");

-- AddForeignKey
ALTER TABLE "ClinicalCalculation" ADD CONSTRAINT "ClinicalCalculation_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCalculation" ADD CONSTRAINT "ClinicalCalculation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCalculation" ADD CONSTRAINT "ClinicalCalculation_organizationPatientId_fkey" FOREIGN KEY ("organizationPatientId") REFERENCES "OrganizationPatient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCalculation" ADD CONSTRAINT "ClinicalCalculation_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "DoctorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalCalculation" ADD CONSTRAINT "ClinicalCalculation_encounterId_fkey" FOREIGN KEY ("encounterId") REFERENCES "ClinicalEncounter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
