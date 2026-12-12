CREATE TYPE "MedicationDoseStatus" AS ENUM ('TAKEN', 'SKIPPED');

CREATE TABLE "MedicationReminder" (
  "id" TEXT NOT NULL,
  "prescriptionItemId" TEXT NOT NULL,
  "timesOfDay" TEXT[] NOT NULL,
  "timezone" TEXT NOT NULL DEFAULT 'Asia/Aden',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MedicationReminder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MedicationDoseLog" (
  "id" TEXT NOT NULL,
  "reminderId" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" "MedicationDoseStatus" NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MedicationDoseLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MedicationReminder_prescriptionItemId_key" ON "MedicationReminder"("prescriptionItemId");
CREATE INDEX "MedicationReminder_enabled_idx" ON "MedicationReminder"("enabled");
CREATE UNIQUE INDEX "MedicationDoseLog_reminderId_scheduledAt_key" ON "MedicationDoseLog"("reminderId", "scheduledAt");
CREATE INDEX "MedicationDoseLog_scheduledAt_status_idx" ON "MedicationDoseLog"("scheduledAt", "status");

ALTER TABLE "MedicationReminder" ADD CONSTRAINT "MedicationReminder_prescriptionItemId_fkey" FOREIGN KEY ("prescriptionItemId") REFERENCES "PrescriptionItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicationDoseLog" ADD CONSTRAINT "MedicationDoseLog_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "MedicationReminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
