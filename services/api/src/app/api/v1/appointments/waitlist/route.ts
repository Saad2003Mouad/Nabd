import { prisma } from '@nabd/db';
import { getAvailableSlots, writeAudit, zonedDateKey } from '@nabd/core';
import { requireSession } from '@nabd/auth';
import { z } from 'zod';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const schema = z.object({ organizationId: z.string().min(1), branchId: z.string().min(1).nullable().optional(), doctorProfileId: z.string().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), appointmentType: z.enum(['IN_PERSON', 'TELEMEDICINE']).default('IN_PERSON') });

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const items = await prisma.appointmentWaitlist.findMany({ where: { patientProfileId: user.patientProfileId, status: { in: ['WAITING', 'NOTIFIED'] } }, orderBy: { createdAt: 'desc' }, take: 50, include: { organization: { select: { name: true } }, branch: { select: { name: true } }, doctorProfile: { select: { user: { select: { name: true } } } } } });
    return ok(items);
  } catch (error) { return handleError(error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession(request);
    if (!user.patientProfileId) return fail(403, 'NOT_A_PATIENT', 'هذا الحساب ليس حساب مريض');
    const input = schema.parse(await readJson(request));
    const date = new Date(`${input.date}T12:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.date) return fail(422, 'INVALID_DATE', 'اختر تاريخًا صالحًا في المستقبل');
    const [org, practice, branch] = await Promise.all([
      prisma.organization.findFirst({ where: { id: input.organizationId, status: 'APPROVED' }, select: { id: true, timezone: true } }),
      prisma.doctorOrganization.findFirst({ where: { doctorProfileId: input.doctorProfileId, organizationId: input.organizationId, status: 'ACTIVE', ...(input.branchId ? { OR: [{ branchId: input.branchId }, { branchId: null }] } : {}) }, select: { id: true } }),
      input.branchId ? prisma.organizationBranch.findFirst({ where: { id: input.branchId, organizationId: input.organizationId, isActive: true }, select: { id: true } }) : Promise.resolve({ id: null }),
    ]);
    if (!org) return fail(404, 'ORGANIZATION_NOT_FOUND', 'المؤسسة غير متاحة');
    if (input.date < zonedDateKey(new Date(), org.timezone)) return fail(422, 'INVALID_DATE', 'اختر تاريخًا صالحًا في المستقبل');
    if (!practice) return fail(422, 'DOCTOR_NOT_IN_ORGANIZATION', 'الطبيب غير مرتبط بهذا الموقع');
    if (input.branchId && !branch) return fail(422, 'BRANCH_NOT_FOUND', 'الفرع غير متاح');
    const [slots, schedule] = await Promise.all([
      getAvailableSlots({ organizationId: org.id, branchId: input.branchId ?? undefined, doctorProfileId: input.doctorProfileId, date: input.date, timeZone: org.timezone }),
      prisma.doctorAvailability.findFirst({ where: { organizationId: org.id, doctorProfileId: input.doctorProfileId, dayOfWeek: date.getUTCDay(), isActive: true, ...(input.branchId ? { OR: [{ branchId: input.branchId }, { branchId: null }] } : {}) }, select: { id: true } }),
    ]);
    if (!schedule) return fail(422, 'NO_SCHEDULE', 'لا يوجد دوام مسجل للطبيب في هذا اليوم والموقع');
    if (slots.slots.length) return fail(409, 'SLOTS_AVAILABLE', 'لا توجد حاجة لقائمة الانتظار؛ توجد مواعيد متاحة لهذا اليوم');
    const existing = await prisma.appointmentWaitlist.findFirst({ where: { patientProfileId: user.patientProfileId, doctorProfileId: input.doctorProfileId, organizationId: org.id, branchId: input.branchId ?? null, preferredDate: input.date, status: { in: ['WAITING', 'NOTIFIED'] } } });
    if (existing) return ok(existing);
    const item = await prisma.appointmentWaitlist.create({ data: { patientProfileId: user.patientProfileId, doctorProfileId: input.doctorProfileId, organizationId: org.id, branchId: input.branchId ?? null, preferredDate: input.date, appointmentType: input.appointmentType } });
    await writeAudit({ actorUserId: user.id, organizationId: org.id, action: 'appointment.waitlist.joined', entity: 'AppointmentWaitlist', entityId: item.id, metadata: { doctorProfileId: input.doctorProfileId, branchId: input.branchId ?? null, date: input.date }, ip: clientIp(request), userAgent: request.headers.get('user-agent') });
    return ok(item, { status: 201 });
  } catch (error) { return handleError(error); }
}
