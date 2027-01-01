import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { OrgAffiliations, type OrgAffiliationItem, type BranchOption, type ServiceOption } from '@/components/portal/org-affiliations';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgAffiliationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization, membership } = await requireOrg('/org/affiliations', 'org:read');

  const [affiliations, branches, services, org] = await Promise.all([
    prisma.doctorOrganization.findMany({
      where: { organizationId: organization.id },
      orderBy: { createdAt: 'desc' },
      include: {
        doctorProfile: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } },
          },
        },
        branch: { select: { id: true, name: true, city: true } },
        authorizedServices: {
          where: { isActive: true },
          select: { serviceId: true },
        },
      },
    }),
    prisma.organizationBranch.findMany({
      where: { organizationId: organization.id, isActive: true },
      orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
      select: { id: true, name: true, city: true },
    }),
    prisma.organizationService.findMany({
      where: { organizationId: organization.id, isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, code: true, name: true, durationMinutes: true, isBookable: true, isActive: true },
    }),
    prisma.organization.findUniqueOrThrow({
      where: { id: organization.id },
      select: { status: true, isPublished: true },
    }),
  ]);

  const items: OrgAffiliationItem[] = affiliations.map((affiliation) => ({
    id: affiliation.id,
    status: affiliation.status,
    employmentType: affiliation.employmentType,
    requestMessage: affiliation.requestMessage,
    decisionNote: affiliation.decisionNote,
    createdAt: affiliation.createdAt.toISOString(),
    doctor: {
      id: affiliation.doctorProfile.id,
      name: affiliation.doctorProfile.user.name,
      email: affiliation.doctorProfile.user.email,
      phone: affiliation.doctorProfile.user.phone,
      verificationStatus: affiliation.doctorProfile.verificationStatus,
      specialties: affiliation.doctorProfile.specialties,
      yearsOfExperience: affiliation.doctorProfile.yearsOfExperience,
    },
    branch: affiliation.branch,
    serviceIds: affiliation.authorizedServices.map((row) => row.serviceId),
  }));

  const branchOptions: BranchOption[] = branches;

  const serviceOptions: ServiceOption[] = services;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الأطباء والارتباطات' : 'Doctors & affiliations'}
        subtitle={
          ar
            ? 'اربط الأطباء بفروع مؤسستك عبر دعوة طبيب مسجل على نبض أو مراجعة طلبات الانضمام. الارتباط لا يصبح نشطًا إلا بموافقة الطرفين وتوثيق ترخيص الطبيب واعتماد المؤسسة والفرع، ثم تحديد الخدمات المصرح بها.'
            : 'Link doctors to your branches by inviting an existing NABD doctor or reviewing incoming requests. An affiliation activates only after both sides consent, the doctor’s licence is verified, the organization and branch are approved, and services are authorized.'
        }
      />

      {org.status !== 'APPROVED' ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] leading-5 text-amber-900">
          {ar
            ? 'المؤسسة لم تُعتمد بعد من المنصة، لذلك لا يمكن إرسال دعوات جديدة. يمكنك مراجعة الطلبات الواردة، وتصبح الدعوات والاعتمادات متاحة بعد اعتماد المؤسسة.'
            : 'The organization is not approved by the platform yet, so new invitations are disabled. You can still review incoming requests; invitations unlock after approval.'}
        </p>
      ) : null}

      <OrgAffiliations
        locale={locale}
        items={items}
        branches={branchOptions}
        services={serviceOptions}
        organizationApproved={org.status === 'APPROVED'}
        canWrite={can(membership, 'org:write')}
      />
    </div>
  );
}
