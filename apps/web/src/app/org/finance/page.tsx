import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgFinance, type InvoicePatient, type InvoiceRow } from '@/components/portal/org-finance';
import { PageHeader } from '@/components/portal/ui';

export default async function OrgFinancePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/finance', 'finance:read');

  const [invoices, patients] = await Promise.all([
    prisma.invoice.findMany({
      where: { organizationId: organization.id },
      orderBy: [{ issuedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        items: true,
        payments: { where: { status: 'SUCCEEDED' }, orderBy: { paidAt: 'desc' } },
        organizationPatient: {
          include: { patientProfile: { include: { user: { select: { name: true } } } } },
        },
      },
    }),
    prisma.organizationPatient.findMany({
      where: { organizationId: organization.id, status: 'ACTIVE' },
      orderBy: { updatedAt: 'desc' },
      take: 200,
      include: { patientProfile: { include: { user: { select: { name: true } } } } },
    }),
  ]);

  const rows: InvoiceRow[] = invoices.map((invoice) => ({
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    patientName: invoice.organizationPatient.patientProfile.user.name,
    fileNumber: invoice.organizationPatient.fileNumber,
    total: Number(invoice.total),
    paid: invoice.payments.reduce((total, payment) => total + Number(payment.amount), 0),
    currency: invoice.currency,
    issuedAtLabel: invoice.issuedAt ? formatDateInZone(invoice.issuedAt, organization.timezone, locale) : '—',
    dueAtLabel: invoice.dueAt ? formatDateInZone(invoice.dueAt, organization.timezone, locale) : null,
    items: invoice.items.map((item) => ({
      id: item.id,
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    })),
    payments: invoice.payments.map((payment) => ({
      id: payment.id,
      amount: Number(payment.amount),
      method: payment.method,
      paidAtLabel: payment.paidAt ? formatDateInZone(payment.paidAt, organization.timezone, locale) : '—',
    })),
  }));

  const patientOptions: InvoicePatient[] = patients.map((patient) => ({
    id: patient.id,
    name: patient.patientProfile.user.name,
    fileNumber: patient.fileNumber,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'المالية والفواتير' : 'Finance & invoices'}
        subtitle={
          ar
            ? `${organization.name} — فواتير ومدفوعات مسجلة يدويًا. لا توجد بوابة دفع إلكتروني.`
            : `${organization.name} — invoices and payments recorded manually. No online payment gateway.`
        }
      />
      <OrgFinance locale={locale} invoices={rows} patients={patientOptions} />
    </div>
  );
}
