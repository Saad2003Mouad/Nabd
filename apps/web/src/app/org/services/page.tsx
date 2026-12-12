import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgServices, type ServiceRow } from '@/components/portal/org-services';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgServicesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/services');

  const services = await prisma.organizationService.findMany({
    where: { organizationId: organization.id },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    include: { department: { select: { name: true } } },
  });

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
    departmentName: service.department?.name ?? null,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الخدمات والأسعار' : 'Services & pricing'}
        subtitle={ar ? 'الخدمات النشطة هي فقط التي تظهر للمرضى عند الحجز. السعر والمدة يُستخدمان في الموعد.' : 'Only active services appear to patients when booking. Price and duration are carried into the appointment.'}
      />
      <OrgServices locale={locale} initial={rows} />
    </div>
  );
}
