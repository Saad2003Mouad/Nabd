import { CalendarDays } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, formatTimeInZone, zonedDateKey } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { DoctorQueue, type QueueAppointment } from '@/components/portal/doctor-queue';
import { PageHeader } from '@/components/portal/ui';

export default async function DoctorQueuePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/queue');
  const now = new Date();

  const rows = await prisma.appointment.findMany({
    where: {
      doctorProfileId,
      startAt: { gte: new Date(now.getTime() - 24 * 60 * 60_000), lte: new Date(now.getTime() + 36 * 60 * 60_000) },
      status: { notIn: ['CANCELLED', 'RESCHEDULED'] },
    },
    orderBy: { startAt: 'asc' },
    include: {
      organization: { select: { id: true, name: true, timezone: true } },
      branch: { select: { name: true } },
      service: { select: { name: true } },
      organizationPatient: {
        include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } },
      },
    },
  });

  const items: QueueAppointment[] = rows
    .filter((row) => zonedDateKey(row.startAt, row.organization.timezone) === zonedDateKey(now, row.organization.timezone))
    .map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      reason: row.reason,
      patientProfileId: row.organizationPatient.patientProfileId,
      patientName: row.organizationPatient.patientProfile.user.name,
      patientPhone: row.organizationPatient.patientProfile.user.phone,
      fileNumber: row.organizationPatient.fileNumber,
      organizationId: row.organizationId,
      organizationName: row.organization.name,
      branchName: row.branch.name,
      serviceName: row.service.name,
      timeZone: row.organization.timezone,
      timeLabel: formatTimeInZone(row.startAt, row.organization.timezone, 'en'),
    }));

  const todayLabel = rows[0] ? formatDateInZone(rows[0].startAt, rows[0].organization.timezone, locale) : new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', numberingSystem: 'latn' }).format(now);
  const locations = Array.from(new Set(items.map((item) => `${item.organizationName} · ${item.branchName}`)));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'قائمة الانتظار' : "Today's queue"}
        subtitle={`${todayLabel}${locations.length ? ` — ${locations.join(' · ')}` : ''}`}
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[9px] font-bold text-slate-600 ring-1 ring-slate-200">
            <CalendarDays className="h-3.5 w-3.5 text-blue-500" /> {ar ? 'مواعيد حقيقية من قاعدة البيانات' : 'Live appointments from the database'}
          </span>
        }
      />
      <DoctorQueue locale={locale} initial={items} />
    </div>
  );
}
