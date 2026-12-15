import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, handleError, ok, readJson } from '@/lib/http';
import { ensureDraftEncounter, requireDoctorPatientPractice } from '@/lib/clinical';

const schema = z.object({
  appointmentId: z.string().min(1).optional(),
});

/**
 * Starts or resumes the doctor's draft visit for this patient. The client never
 * creates a signed note; signing is a separate explicit action.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = schema.parse(await readJson(request).catch(() => ({})));
    const { encounter, created } = await ensureDraftEncounter(user, practice, {
      appointmentId: input.appointmentId,
    });

    if (created) {
      await writeAudit({
        organizationId: practice.organizationId,
        actorUserId: user.id,
        action: 'encounter.created',
        entity: 'ClinicalEncounter',
        entityId: encounter.id,
        metadata: {
          organizationPatientId: practice.id,
          fileNumber: practice.fileNumber,
          appointmentId: encounter.appointmentId,
          source: 'doctor_chart',
        },
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent'),
      });
    }

    return ok({ encounter, created }, { status: created ? 201 : 200 });
  } catch (error) {
    return handleError(error);
  }
}
