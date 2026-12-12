import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit, zonedDateKey } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({ scheduledAt: z.string().datetime(), status: z.enum(['TAKEN', 'SKIPPED']) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const { id } = await params;
    const input = schema.parse(await readJson(request));
    const scheduledAt = new Date(input.scheduledAt);
    const reminder = await prisma.medicationReminder.findFirst({ where: { id, enabled: true, prescriptionItem: { prescription: { organizationPatient: { patientProfileId: user.patientProfileId }, status: { in: ['ISSUED', 'DISPENSED'] } } } }, select: { id: true, timesOfDay: true, timezone: true, prescriptionItem: { select: { durationDays: true, prescription: { select: { issuedAt: true, createdAt: true } } } } } });
    if (!reminder) return fail(404, 'REMINDER_NOT_FOUND', 'التذكير غير متاح');
    const now = Date.now();
    if (scheduledAt.getTime() > now + 5 * 60_000 || zonedDateKey(scheduledAt, reminder.timezone) !== zonedDateKey(new Date(now), reminder.timezone)) return fail(422, 'INVALID_DOSE_TIME', 'يمكن تسجيل جرعات اليوم فقط');
    const issuedAt = reminder.prescriptionItem.prescription.issuedAt ?? reminder.prescriptionItem.prescription.createdAt;
    if (reminder.prescriptionItem.durationDays && now > issuedAt.getTime() + reminder.prescriptionItem.durationDays * 86_400_000) return fail(409, 'MEDICATION_EXPIRED', 'انتهت مدة الوصفة ولا يمكن تسجيل جرعة لها');
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: reminder.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(scheduledAt);
    const localTime = `${parts.find((item) => item.type === 'hour')?.value}:${parts.find((item) => item.type === 'minute')?.value}`;
    if (!reminder.timesOfDay.includes(localTime)) return fail(422, 'UNSCHEDULED_DOSE', 'هذا الوقت غير موجود في جدول التذكير');
    const dose = await prisma.medicationDoseLog.upsert({ where: { reminderId_scheduledAt: { reminderId: reminder.id, scheduledAt } }, update: { status: input.status, recordedAt: new Date() }, create: { reminderId: reminder.id, scheduledAt, status: input.status } });
    await writeAudit({ actorUserId: user.id, action: `medication.dose.${input.status.toLowerCase()}`, entity: 'MedicationDoseLog', entityId: dose.id, metadata: { status: dose.status }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(dose);
  } catch (error) { return handleError(error); }
}
