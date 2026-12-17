import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { DoctorLeaves } from '@/components/portal/doctor-leaves';
import { PageHeader } from '@/components/portal/ui';

export default async function DoctorLeavesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/leaves');

  const [leaves, practices] = await Promise.all([
    prisma.doctorLeave.findMany({
      where: { doctorProfileId },
      orderBy: { startAt: 'desc' },
      take: 100,
      include: {
        organization: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
    prisma.doctorOrganization.findMany({
      where: { doctorProfileId, status: 'ACTIVE', branchId: { not: null } },
      orderBy: { createdAt: 'asc' },
      include: {
        organization: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الإجازات وأوقات التوقف' : 'Leave & time off'}
        subtitle={
          ar
            ? 'أي إجازة هنا تُستبعد فورًا من التوفر في جميع المواقع التي يشملها نطاق الإجازة، ويمنع الخادم الحجز خلالها.'
            : 'Any leave here is immediately excluded from availability in every covered location, and the server blocks booking during it.'
        }
      />
      <DoctorLeaves
        locale={locale}
        leaves={leaves.map((leave) => ({
          id: leave.id,
          startAt: leave.startAt.toISOString(),
          endAt: leave.endAt.toISOString(),
          status: leave.status,
          reason: leave.reason,
          organizationName: leave.organization?.name ?? null,
          branchName: leave.branch?.name ?? null,
        }))}
        practices={practices
          .filter((practice) => practice.branch)
          .map((practice) => ({
            key: `${practice.organization.id}:${practice.branch!.id}`,
            organizationId: practice.organization.id,
            branchId: practice.branch!.id,
            label: `${practice.organization.name} · ${practice.branch!.name}`,
          }))}
      />
    </div>
  );
}
