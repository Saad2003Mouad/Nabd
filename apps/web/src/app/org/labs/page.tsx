import { FlaskConical } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { LabResultForm } from '@/components/portal/lab-result-form';
import { LabOrderReports } from '@/components/portal/lab-order-reports';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function OrganizationLabsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization, membership } = await requireOrg('/org/labs', 'labs:read');
  const orders = await prisma.labOrder.findMany({
    where: { organizationId: organization.id }, orderBy: [{ status: 'asc' }, { orderedAt: 'desc' }], take: 100,
    select: {
      id: true, status: true, priority: true, testNames: true, notes: true, orderedAt: true,
      doctorProfile: { select: { user: { select: { name: true } } } },
      organizationPatient: { select: { fileNumber: true, patientProfile: { select: { user: { select: { name: true } } } } } },
      results: { orderBy: { resultedAt: 'desc' }, select: { id: true, testName: true, value: true, unit: true, referenceRange: true, flag: true, resultedAt: true } },
    },
  });
  const actionable = await prisma.labOrder.count({ where: { organizationId: organization.id, status: { in: ['ORDERED', 'COLLECTED', 'IN_PROGRESS'] } } });

  return <div className="space-y-5">
    <PageHeader title={ar ? 'المختبر والنتائج' : 'Laboratory & results'} subtitle={ar ? `${actionable} طلبًا بانتظار المعالجة. تُحفظ النتائج ضمن سجل المريض وتظهر للطبيب والمريض.` : `${actionable} orders need attention. Results are saved to the patient chart for care teams and patients.`} />
    {orders.length ? <div className="space-y-3">{orders.map((order) => <Panel key={order.id}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="break-words text-[12px] font-bold text-navy-900">{order.organizationPatient.patientProfile.user.name}</h2><p className="mt-1 text-[9px] text-slate-500">{ar ? 'رقم الملف' : 'File'}: <span dir="ltr">{order.organizationPatient.fileNumber}</span> · {ar ? 'الطبيب' : 'Doctor'}: {order.doctorProfile.user.name}</p>{order.testNames.length ? <div className="mt-1.5 flex flex-wrap gap-1">{order.testNames.map((test) => <span key={test} className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700 ring-1 ring-blue-100">{test}</span>)}</div> : null}<p className="mt-1 text-[9px] text-slate-400">{formatDateInZone(order.orderedAt, organization.timezone, locale)}{order.priority !== 'ROUTINE' ? ` · ${order.priority}` : ''}{order.notes ? ` · ${order.notes}` : ''}</p></div>
        <StatusBadge status={order.status} locale={locale} />
      </div>
      {order.results.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{order.results.map((result) => <div key={result.id} className="min-w-0 rounded-xl border border-slate-100 p-3"><p className="break-words text-[10px] font-bold text-navy-900">{result.testName}</p><p className="mt-1 break-words text-sm font-extrabold text-navy-800">{result.value ?? '—'} {result.unit ?? ''}</p><p className="mt-1 text-[9px] text-slate-500">{result.referenceRange ? `${ar ? 'المدى المرجعي' : 'Reference'}: ${result.referenceRange}` : ''}{result.flag ? ` · ${result.flag}` : ''}</p><time className="mt-1 block text-[8px] text-slate-400">{formatDateInZone(result.resultedAt, organization.timezone, locale)}</time></div>)}</div> : null}
      {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' ? <LabResultForm locale={locale} orderId={order.id} /> : null}
      <LabOrderReports
        locale={locale}
        orderId={order.id}
        canWrite={can(membership, 'labs:write')}
      />
    </Panel>)}</div> : <EmptyState icon={<FlaskConical className="h-5 w-5" />} title={ar ? 'لا توجد طلبات مختبر' : 'No laboratory orders'} body={ar ? 'تظهر هنا طلبات الفحوص التي ينشئها الأطباء للمؤسسة.' : 'Tests ordered for this organization by its doctors appear here.'} />}
    {orders.length === 100 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض أحدث 100 طلب.' : 'Showing the latest 100 orders.'}</p> : null}
  </div>;
}
