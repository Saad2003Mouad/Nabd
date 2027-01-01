import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { OrgDepartments, type DepartmentRow, type BranchOption } from '@/components/portal/org-departments';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgDepartmentsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization, membership } = await requireOrg('/org/departments', 'org:read');

  const [departments, branches] = await Promise.all([
    prisma.department.findMany({
      where: { organizationId: organization.id },
      orderBy: { name: 'asc' },
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { services: true } },
      },
    }),
    prisma.organizationBranch.findMany({
      where: { organizationId: organization.id, isActive: true },
      orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
      select: { id: true, name: true, city: true },
    }),
  ]);

  const rows: DepartmentRow[] = departments.map((department) => ({
    id: department.id,
    name: department.name,
    code: department.code,
    description: department.description,
    isActive: department.isActive,
    branchId: department.branchId,
    branchName: department.branch?.name ?? null,
    serviceCount: department._count.services,
  }));

  const branchOptions: BranchOption[] = branches;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الأقسام' : 'Departments'}
        subtitle={
          ar
            ? 'نظّم خدمات المؤسسة داخل أقسام (مثل الباطنة، الأطفال، المختبر). يمكن ربط القسم بفرع محدد أو تركه على مستوى المؤسسة كلها.'
            : 'Group organization services into departments (e.g. Internal medicine, Pediatrics, Lab). A department can be branch-specific or shared across the organization.'
        }
      />
      <OrgDepartments locale={locale} initial={rows} branches={branchOptions} canWrite={can(membership, 'org:write')} />
    </div>
  );
}
