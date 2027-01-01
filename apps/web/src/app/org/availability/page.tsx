import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { OrgAvailability, type OrgAvailabilityRow } from '@/components/portal/org-availability';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgAvailabilityPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization, membership } = await requireOrg('/org/availability', 'org:read');

  const [availability, affiliations] = await Promise.all([
    prisma.doctorAvailability.findMany({
      where: { organizationId: organization.id, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        doctorProfile: {
          select: {
            id: true,
            verificationStatus: true,
            user: { select: { name: true } },
          },
        },
        branch: { select: { id: true, name: true, city: true, isActive: true } },
      },
    }),
    prisma.doctorOrganization.findMany({
      where: { organizationId: organization.id, status: 'ACTIVE' },
      select: { doctorProfileId: true, branchId: true },
    }),
  ]);

  const activePairs = new Set(
    affiliations
      .filter((link) => link.branchId)
      .map((link) => `${link.doctorProfileId}:${link.branchId}`),
  );

  const rows: OrgAvailabilityRow[] = availability.map((row) => ({
    id: row.id,
    doctorProfileId: row.doctorProfileId,
    doctorName: row.doctorProfile.user.name,
    verificationStatus: row.doctorProfile.verificationStatus,
    branchId: row.branchId,
    branchName: row.branch?.name ?? '—',
    branchCity: row.branch?.city ?? null,
    branchActive: row.branch?.isActive ?? false,
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    slotDurationMinutes: row.slotDurationMinutes,
    appointmentType: row.appointmentType,
    isApproved: row.isApproved,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    affiliationActive: row.branchId ? activePairs.has(`${row.doctorProfileId}:${row.branchId}`) : false,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'جداول الأطباء واعتمادها' : 'Doctor schedules & approval'}
        subtitle={
          ar
            ? 'الأوقات التي يضيفها الأطباء المرتبطون بفروعكم تصل كمسودة. اعتماد المؤسسة للوقت شرط أساسي لظهوره للحجز، إلى جانب توثيق ترخيص الطبيب والخدمات المصرح بها.'
            : 'Windows added by doctors affiliated with your branches arrive as drafts. Organization approval is required before any window becomes bookable, alongside the doctor’s verified licence and authorized services.'
        }
      />

      <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-[10px] leading-5 text-blue-900">
        <span className="mt-0.5">ℹ</span>
        <p>
          {ar
            ? 'إلغاء اعتماد وقت لا يلغي المواعيد المؤكدة مسبقًا، لكنه يمنع أي حجز جديد خلاله. يُحسب التوفر دائمًا على الجدول الكامل للطبيب عبر جميع مواقع عمله.'
            : 'Revoking approval does not cancel already confirmed appointments, but blocks any new booking in that window. Availability is always computed against the doctor’s full calendar across all locations.'}
        </p>
      </div>

      <OrgAvailability locale={locale} rows={rows} canWrite={can(membership, 'org:write')} />
    </div>
  );
}
