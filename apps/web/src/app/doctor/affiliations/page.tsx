import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { DoctorAffiliations } from '@/components/portal/doctor-affiliations';
import { PageHeader } from '@/components/portal/ui';

export default async function DoctorAffiliationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/affiliations');

  const affiliations = await prisma.doctorOrganization.findMany({
    where: { doctorProfileId },
    orderBy: { createdAt: 'desc' },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          type: true,
          city: true,
          timezone: true,
          status: true,
          isPublished: true,
        },
      },
      branch: { select: { id: true, name: true, city: true, address: true } },
      authorizedServices: {
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        include: {
          service: {
            select: {
              id: true,
              code: true,
              name: true,
              durationMinutes: true,
              price: true,
              currency: true,
              isActive: true,
              isBookable: true,
            },
          },
        },
      },
    },
  });

  const items = affiliations.map((affiliation) => ({
    id: affiliation.id,
    status: affiliation.status,
    employmentType: affiliation.employmentType,
    requestMessage: affiliation.requestMessage,
    decisionNote: affiliation.decisionNote,
    createdAt: affiliation.createdAt.toISOString(),
    organization: affiliation.organization,
    branch: affiliation.branch,
    authorizedServices: affiliation.authorizedServices.map((row) => ({
      id: row.id,
      serviceId: row.serviceId,
      service: { ...row.service, price: Number(row.service.price ?? 0) },
    })),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'مواقع العمل والارتباطات' : 'Practice locations & affiliations'}
        subtitle={
          ar
            ? 'ملف مهني واحد يمكن أن يرتبط بعدة مؤسسات وفروع. كل ارتباط يتطلب موافقة الطرفين ولا يصبح نشطًا قبل توثيق ترخيصك واعتماد المؤسسة واعتماد الجدول.'
            : 'One professional profile can link to multiple organizations and branches. Each affiliation needs mutual consent and activates only after licence verification, organization approval, and schedule approval.'
        }
      />
      <DoctorAffiliations locale={locale} items={items} />
    </div>
  );
}
