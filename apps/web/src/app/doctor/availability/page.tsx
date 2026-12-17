import Link from 'next/link';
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
      where: {
        doctorProfileId,
        status: 'ACTIVE',
        branchId: { not: null },
        branch: { isActive: true },
        organization: { status: 'APPROVED' },
      },
      orderBy: { createdAt: 'asc' },
      include: {
        organization: { select: { id: true, name: true, timezone: true } },
        branch: { select: { id: true, name: true, city: true, timezone: true } },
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

  const practices: Practice[] = links
    .filter((link) => link.branch)
    .map((link) => ({
      key: `${link.organization.id}:${link.branch!.id}`,
      organizationId: link.organization.id,
      organizationName: link.organization.name,
      branchId: link.branch!.id,
      branchName: link.branch!.name,
      branchCity: link.branch!.city,
      timeZone: link.branch!.timezone || link.organization.timezone,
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
    isApproved: row.isApproved,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'أوقات العمل' : 'Availability'}
        subtitle={
          ar
            ? 'كل فرع مرتبط بك له جدول مستقل. الأوقات المعتمدة من المؤسسة فقط هي التي تظهر للمرضى عند الحجز، ويُحسب التوفر على مستوى الجدول الكامل للطبيب.'
            : 'Every affiliated branch has its own schedule. Only organization-approved windows are bookable, and availability is checked against the doctor’s full calendar.'
        }
      />
      <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-[10px] leading-5 text-blue-900">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <div>
          <p>
            {ar
              ? 'الأوقات تُفسر بتوقيت فرع المؤسسة، وتُعاد مراجعتها على الخادم عند الحجز. لا يمكن حجز موعد خارج الأوقات المعتمدة، ولا تتجاوز الإجازات أو الفاصل الزمني بين المواقع.'
              : 'Times are interpreted in the branch time zone and re-validated server-side on booking. Appointments cannot fall outside approved windows or overlap leave or travel buffers between locations.'}
          </p>
          <Link href="/doctor/affiliations" className="mt-1 inline-flex font-bold text-blue-700 underline-offset-2 hover:underline">
            {ar ? 'إضافة أو إدارة مواقع العمل ←' : 'Manage practice locations →'}
          </Link>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
        {ar
          ? `${rows.length} وقت عمل نشط عبر ${practices.length} فرع، منها ${rows.filter((row) => row.isApproved).length} معتمد من المؤسسة.`
          : `${rows.length} active windows across ${practices.length} branch(es), ${rows.filter((row) => row.isApproved).length} approved by the organization.`}
      </div>
      <AvailabilityEditor locale={locale} practices={practices} initial={rows} />
    </div>
  );
}
