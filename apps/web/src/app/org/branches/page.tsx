import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgBranches, type BranchRow } from '@/components/portal/org-branches';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgBranchesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/branches', 'org:read');

  const branches = await prisma.organizationBranch.findMany({
    where: { organizationId: organization.id },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    include: {
      _count: { select: { doctorOrganizations: true, appointments: true } },
    },
  });

  const upcoming = await prisma.appointment.groupBy({
    by: ['branchId'],
    where: {
      organizationId: organization.id,
      startAt: { gte: new Date() },
      status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
    },
    _count: { _all: true },
  });
  const upcomingByBranch = new Map(upcoming.map((row) => [row.branchId, row._count._all]));

  const rows: BranchRow[] = branches.map((branch) => ({
    id: branch.id,
    name: branch.name,
    code: branch.code,
    address: branch.address,
    city: branch.city,
    phone: branch.phone,
    email: branch.email,
    timezone: branch.timezone,
    isPrimary: branch.isPrimary,
    isActive: branch.isActive,
    doctors: branch._count.doctorOrganizations,
    appointments: branch._count.appointments,
    upcoming: upcomingByBranch.get(branch.id) ?? 0,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الفروع' : 'Branches'}
        subtitle={
          ar
            ? `${organization.name} — كل فرع بموقعه ومنطقته الزمنية. الحجز يعرض موقع العمل الفعلي للطبيب.`
            : `${organization.name} — every branch with its own location and time zone. Booking shows the doctor's actual practice location.`
        }
      />
      <OrgBranches locale={locale} initial={rows} />
    </div>
  );
}
