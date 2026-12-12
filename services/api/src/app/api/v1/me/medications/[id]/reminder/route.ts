import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({ enabled: z.boolean(), timesOfDay: z.array(z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)).min(1).max(12), timezone: z.string().min(1).max(80) });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const { id: medicationId } = await params;
    const input = schema.parse(await readJson(request));
    try { new Intl.DateTimeFormat('en', { timeZone: input.timezone }); } catch { return fail(422, 'INVALID_TIMEZONE', 'المنطقة الزمنية غير صالحة'); }
    const times = [...new Set(input.timesOfDay)].sort();
    if (times.length !== input.timesOfDay.length) return fail(422, 'DUPLICATE_TIMES', 'لا تكرر وقت الجرعة');
    const item = await prisma.prescriptionItem.findFirst({ where: { id: medicationId, prescription: { organizationPatient: { patientProfileId: user.patientProfileId }, status: { in: ['ISSUED', 'DISPENSED'] } } }, select: { id: true, durationDays: true, prescription: { select: { issuedAt: true } } } });
    if (!item) return fail(404, 'MEDICATION_NOT_FOUND', 'الدواء غير موجود ضمن وصفاتك الصادرة');
    if (item.durationDays && item.prescription.issuedAt && Date.now() > item.prescription.issuedAt.getTime() + item.durationDays * 86_400_000) return fail(409, 'MEDICATION_INACTIVE', 'انتهت مدة الوصفة ولا يمكن جدولة تذكير لها');
    const reminder = await prisma.medicationReminder.upsert({ where: { prescriptionItemId: medicationId }, update: { enabled: input.enabled, timesOfDay: times, timezone: input.timezone }, create: { prescriptionItemId: medicationId, enabled: input.enabled, timesOfDay: times, timezone: input.timezone } });
    await writeAudit({ actorUserId: user.id, action: 'medication.reminder.updated', entity: 'MedicationReminder', entityId: reminder.id, metadata: { enabled: reminder.enabled, timesCount: reminder.timesOfDay.length }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(reminder);
  } catch (error) { return handleError(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const { id: medicationId } = await params;
    const reminder = await prisma.medicationReminder.findFirst({ where: { prescriptionItemId: medicationId, prescriptionItem: { prescription: { organizationPatient: { patientProfileId: user.patientProfileId } } } }, select: { id: true } });
    if (!reminder) return fail(404, 'REMINDER_NOT_FOUND', 'التذكير غير موجود');
    await prisma.medicationReminder.update({ where: { id: reminder.id }, data: { enabled: false } });
    await writeAudit({ actorUserId: user.id, action: 'medication.reminder.disabled', entity: 'MedicationReminder', entityId: reminder.id, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok({ id: reminder.id, enabled: false });
  } catch (error) { return handleError(error); }
}
