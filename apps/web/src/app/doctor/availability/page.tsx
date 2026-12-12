import { CalendarClock, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { AvailabilityEditor, type AvailabilityRow, type Practice } from '@/components/portal/availability-editor';
import { PageHeader } from '@/components/portal/ui';

export default async function DoctorAvailabilityPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/availability');

  const [links, availability] = await Promise.all([
    prisma.doctorOrganization.findMany({
      where: { doctorProfileId, status: 'ACTIVE', organization: { status: 'APPROVED' } },
      orderBy: { createdAt: 'asc' },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            timezone: true,
            branches: { where: { isActive: true }, orderBy: { isPrimary: 'desc' }, select: { id: true, name: true, city: true } },
          },
        },
        branch: { select: { id: true, name: true } },
      },
    }),
    prisma.doctorAvailability.findMany({
      where: { doctorProfileId, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        organization: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
  ]);

  const practices: Practice[] = links.map((link) => ({
    organizationId: link.organization.id,
    organizationName: link.organization.name,
    timeZone: link.organization.timezone,
    branches: link.organization.branches,
    lockedBranchId: link.branch?.id ?? null,
  }));

  const rows: AvailabilityRow[] = availability.map((row) => ({
    id: row.id,
    organizationId: row.organizationId,
    organizationName: row.organization.name,
    branchId: row.branchId,
    branchName: row.branch?.name ?? row.organization.name,
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    slotDurationMinutes: row.slotDurationMinutes,
    appointmentType: row.appointmentType,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'أوقات العمل' : 'Availability'}
        subtitle={ar ? 'كل موقع عمل له جدول مستقل. الأوقات المعروضة هنا هي ما يراه المرضى عند الحجز.' : 'Every practice location has its own schedule. What you set here is exactly what patients can book.'}
      />
      <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-[10px] leading-5 text-blue-900">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          {ar
            ? 'الأوقات تُفسر بتوقيت المؤسسة نفسه، ويُعاد التحقق منها على الخادم عند الحجز. لا يمكن حجز موعد خارج هذه الأوقات.'
            : 'Times are interpreted in the organization’s own time zone and re-validated server-side on booking. Appointments cannot be created outside these windows.'}
        </p>
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
        {ar ? `${rows.length} وقت عمل نشط عبر ${practices.length} موقع.` : `${rows.length} active windows across ${practices.length} practice location(s).`}
      </div>
      <AvailabilityEditor locale={locale} practices={practices} initial={rows} />
    </div>
  );
}
