import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, handleError, ok, readJson } from '@/lib/http';
import { requireDoctorPatientPractice } from '@/lib/clinical';

const schema = z.object({
  bloodType: z.string().trim().max(8).optional(),
  emergencyName: z.string().trim().max(160).optional(),
  emergencyPhone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(2000).optional(),
});

/**
 * Updates the administrative/emergency fields of a patient file. Clinical
 * diagnoses, allergies, and medications have their own audited endpoints.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    const { id } = await params;
    const practice = await requireDoctorPatientPractice(user, id);
    const input = schema.parse(await readJson(request));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.patientProfile.update({
        where: { id: practice.patientProfileId },
        data: {
          ...(input.bloodType !== undefined ? { bloodType: input.bloodType || null } : {}),
          ...(input.emergencyName !== undefined ? { emergencyName: input.emergencyName || null } : {}),
          ...(input.emergencyPhone !== undefined ? { emergencyPhone: input.emergencyPhone || null } : {}),
          ...(input.city !== undefined ? { city: input.city || null } : {}),
          ...(input.address !== undefined ? { address: input.address || null } : {}),
        },
        select: {
          bloodType: true,
          emergencyName: true,
          emergencyPhone: true,
          city: true,
          address: true,
        },
      });
      if (input.notes !== undefined) {
        await tx.organizationPatient.update({
          where: { id: practice.id },
          data: { notes: input.notes || null },
        });
      }
      return tx.organizationPatient.findUniqueOrThrow({
        where: { id: practice.id },
        select: {
          notes: true,
          patientProfile: {
            select: {
              bloodType: true,
              emergencyName: true,
              emergencyPhone: true,
              city: true,
              address: true,
            },
          },
        },
      });
    });

    await writeAudit({
      organizationId: practice.organizationId,
      actorUserId: user.id,
      action: 'patient.profile_updated',
      entity: 'PatientProfile',
      entityId: practice.patientProfileId,
      metadata: {
        organizationPatientId: practice.id,
        fileNumber: practice.fileNumber,
        fields: Object.keys(input),
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
