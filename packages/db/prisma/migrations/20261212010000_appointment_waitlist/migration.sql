CREATE TYPE "WaitlistStatus" AS ENUM ('WAITING', 'NOTIFIED', 'BOOKED', 'CANCELLED', 'EXPIRED');

CREATE TABLE "AppointmentWaitlist" (
  "id" TEXT NOT NULL,
  "patientProfileId" TEXT NOT NULL,
  "doctorProfileId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "branchId" TEXT,
  "preferredDate" TEXT NOT NULL,
  "appointmentType" "AppointmentType" NOT NULL DEFAULT 'IN_PERSON',
  "status" "WaitlistStatus" NOT NULL DEFAULT 'WAITING',
  "notifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AppointmentWaitlist_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AppointmentWaitlist_organizationId_doctorProfileId_preferredDate_status_idx" ON "AppointmentWaitlist"("organizationId", "doctorProfileId", "preferredDate", "status");
CREATE INDEX "AppointmentWaitlist_patientProfileId_status_idx" ON "AppointmentWaitlist"("patientProfileId", "status");

ALTER TABLE "AppointmentWaitlist" ADD CONSTRAINT "AppointmentWaitlist_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AppointmentWaitlist" ADD CONSTRAINT "AppointmentWaitlist_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "DoctorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AppointmentWaitlist" ADD CONSTRAINT "AppointmentWaitlist_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AppointmentWaitlist" ADD CONSTRAINT "AppointmentWaitlist_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "OrganizationBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;