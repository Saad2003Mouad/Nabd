import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { OrgServices, type ServiceRow, type DepartmentOption } from '@/components/portal/org-services';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgServicesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization, membership } = await requireOrg('/org/services', 'org:read');

  const [services, departments] = await Promise.all([
    prisma.organizationService.findMany({
      where: { organizationId: organization.id },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: { department: { select: { name: true } } },
    }),
    prisma.department.findMany({
      where: { organizationId: organization.id, isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    }),
  ]);

  const rows: ServiceRow[] = services.map((service) => ({
    id: service.id,
    code: service.code,
    name: service.name,
    description: service.description,
    type: service.type,
    durationMinutes: service.durationMinutes,
    price: Number(service.price ?? 0),
    currency: service.currency,
    isActive: service.isActive,
    isBookable: service.isBookable,
    departmentId: service.departmentId,
    departmentName: service.department?.name ?? null,
  }));

  const departmentOptions: DepartmentOption[] = departments;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الخدمات والأسعار' : 'Services & pricing'}
        subtitle={
          ar
            ? 'تُعرَّف الخدمة هنا بمدة وسعر ونوع وقسم. لا تظهر الخدمة للمرضى إلا إذا كانت نشطة وقابلة للحجز ومرتبطة بطبيب مصرح له بها في فرع نشط.'
            : 'Define each service with duration, price, type, and department. A service is only visible to patients when active, bookable, and assigned to an authorized doctor at an active branch.'
        }
      />
      <OrgServices locale={locale} initial={rows} departments={departmentOptions} canWrite={can(membership, 'org:write')} />
    </div>
  );
}
