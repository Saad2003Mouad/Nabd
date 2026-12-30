import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { buildClinicalIntelligence, loadApprovedLabKnowledge, loadApprovedMedicationKnowledge } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';
import { requireDoctorPatientAccess } from '@/lib/clinical';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const url = new URL(request.url);
    const organizationId = url.searchParams.get('organizationId')?.trim();
    if (!organizationId) return fail(400, 'MISSING_ORGANIZATION', 'organizationId مطلوب');

    const { practice, chart } = await requireDoctorPatientAccess(user, id, organizationId);
    const [knowledge, labKnowledge] = await Promise.all([
      loadApprovedMedicationKnowledge(prisma),
      loadApprovedLabKnowledge(prisma),
    ]);
    const intelligence = buildClinicalIntelligence({
      patient: {
        id: practice.patientProfile.id,
        name: practice.patientProfile.user.name,
        dateOfBirth: practice.patientProfile.dateOfBirth,
        gender: practice.patientProfile.gender,
        bloodType: practice.patientProfile.bloodType,
      },
      chart: {
        allergies: chart.allergies,
        conditions: chart.conditions,
        medications: chart.medications,
        prescriptions: chart.prescriptions,
        labs: chart.labs,
        encounters: chart.encounters,
      },
      knowledge,
      labKnowledge,
      organizationId: practice.organizationId,
    });

    const calculations = await prisma.clinicalCalculation.findMany({
      where: { patientProfileId: id, organizationId },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        calculatorId: true,
        calculatorVersion: true,
        title: true,
        category: true,
        inputs: true,
        output: true,
        interpretation: true,
        encounterId: true,
        createdAt: true,
        doctorProfile: { select: { user: { select: { name: true } } } },
      },
    });

    return ok({
      patient: {
        id: practice.patientProfile.id,
        name: practice.patientProfile.user.name,
        fileNumber: practice.fileNumber,
        organizationId: practice.organizationId,
        organizationName: practice.organization.name,
        timezone: practice.organization.timezone,
      },
      intelligence,
      calculations,
    });
  } catch (error) {
    return handleError(error);
  }
}
