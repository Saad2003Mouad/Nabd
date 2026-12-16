import { requireSession } from '@nabd/auth';
import { getPatientChart, writeAudit } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';

/**
 * Read-only record summary for the signed-in patient. It uses the same
 * consent-aware chart builder as the web portal and returns only data the
 * patient is allowed to see. No organization override is passed, so the
 * patient sees their own records across organizations where they exist.
 */
export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');

    const chart = await getPatientChart(user.patientProfileId, undefined, user.id);

    await writeAudit({
      actorUserId: user.id,
      action: 'patient.records_viewed',
      entity: 'PatientProfile',
      entityId: user.patientProfileId,
      metadata: { surface: 'mobile-api' },
    });

    return ok({
      organizations: chart.organizations,
      allergies: chart.allergies.slice(0, 100).map((item) => ({
        id: item.id,
        substance: item.substance,
        reaction: item.reaction,
        severity: item.severity,
        createdAt: item.createdAt,
      })),
      conditions: chart.conditions.slice(0, 100).map((item) => ({
        id: item.id,
        name: item.name,
        code: item.code,
        status: item.status,
        onsetDate: item.onsetDate,
      })),
      medications: chart.medications.slice(0, 100).map((item) => ({
        id: item.id,
        name: item.name,
        dose: item.dose,
        frequency: item.frequency,
        route: item.route,
        startDate: item.startDate,
        isActive: item.isActive,
      })),
      prescriptions: chart.prescriptions.slice(0, 50).map((item) => ({
        id: item.id,
        status: item.status,
        issuedAt: item.issuedAt,
        organizationName: item.organization.name,
        items: item.items.map((entry) => ({
          id: entry.id,
          medicationName: entry.medicationName,
          dose: entry.dose,
          frequency: entry.frequency,
          durationDays: entry.durationDays,
        })),
      })),
      labs: chart.labs.slice(0, 50).map((item) => ({
        id: item.id,
        status: item.status,
        testNames: item.testNames,
        orderedAt: item.orderedAt,
        resultedAt: item.resultedAt,
        organizationName: item.organization.name,
        results: item.results.map((entry) => ({
          id: entry.id,
          testName: entry.testName,
          value: entry.value,
          unit: entry.unit,
          referenceRange: entry.referenceRange,
          flag: entry.flag,
          resultedAt: entry.resultedAt,
        })),
      })),
      imaging: chart.imaging.slice(0, 50).map((item) => ({
        id: item.id,
        modality: item.modality,
        bodyPart: item.bodyPart,
        status: item.status,
        orderedAt: item.orderedAt,
        organizationName: item.organization.name,
      })),
      encounters: chart.encounters.slice(0, 50).map((item) => ({
        id: item.id,
        signedAt: item.signedAt,
        chiefComplaint: item.chiefComplaint,
        assessment: item.assessment,
        plan: item.plan,
        organizationName: item.organization.name,
        doctorName: item.doctorProfile.user.name,
        diagnoses: item.diagnoses.map((diagnosis) => diagnosis.description),
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}
