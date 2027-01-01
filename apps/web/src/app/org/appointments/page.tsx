import { prisma } from '@nabd/db';
import { formatTimeInZone, zonedDateKey } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgAppointments, type OrgAppointmentRow } from '@/components/portal/org-appointments';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgAppointmentsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/appointments', 'appointments:read');
  const now = new Date();
  const from = new Date(now.getTime() - 45 * 24 * 60 * 60_000);
  const to = new Date(now.getTime() + 75 * 24 * 60 * 60_000);

  const rows = await prisma.appointment.findMany({
    where: { organizationId: organization.id, startAt: { gte: from, lte: to } },
    orderBy: { startAt: 'asc' },
    take: 400,
    include: {
      organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } } },
      doctorProfile: { include: { user: { select: { name: true } } } },
      service: { select: { name: true, price: true, currency: true } },
      branch: { select: { name: true } },
    },
  });

  const items: OrgAppointmentRow[] = rows.map((row) => {
    const dateKey = zonedDateKey(row.startAt, organization.timezone);
    return {
      id: row.id,
      reference: row.reference,
      startAt: row.startAt.toISOString(),
      dateKey,
      dateLabel: new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { timeZone: organization.timezone, day: 'numeric', month: 'short', numberingSystem: 'latn' }).format(row.startAt),
      timeLabel: formatTimeInZone(row.startAt, organization.timezone, 'en'),
      patientName: row.organizationPatient.patientProfile.user.name,
      patientPhone: row.organizationPatient.patientProfile.user.phone,
      doctorName: row.doctorProfile.user.name,
      serviceName: row.service.name,
      branchName: row.branch.name,
      status: row.status,
      reason: row.reason,
      amount: Number(row.service.price ?? 0),
      currency: row.service.currency,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'المواعيد' : 'Appointments'}
        subtitle={ar ? `${organization.name} — كل المواعيد الحقيقية مع تسجيل الوصول والإلغاء.` : `${organization.name} — every real appointment, with check-in and cancellation.`}
      />
      <OrgAppointments locale={locale} rows={items} todayKey={zonedDateKey(now, organization.timezone)} />
    </div>
  );
}
