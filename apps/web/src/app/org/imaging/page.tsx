import { ScanLine } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { ImagingReportForm } from '@/components/portal/imaging-report-form';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function OrganizationImagingPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { organization } = await requireOrg('/org/imaging', 'imaging:read');
  const orders = await prisma.imagingOrder.findMany({ where: { organizationId: organization.id }, orderBy: [{ status: 'asc' }, { orderedAt: 'desc' }], take: 100, select: {
    id: true, status: true, priority: true, modality: true, bodyPart: true, notes: true, orderedAt: true,
    doctorProfile: { select: { user: { select: { name: true } } } },
    organizationPatient: { select: { fileNumber: true, patientProfile: { select: { user: { select: { name: true } } } } } },
    results: { orderBy: { resultedAt: 'desc' }, select: { id: true, findings: true, impression: true, resultedAt: true } },
  } });
  const pending = await prisma.imagingOrder.count({ where: { organizationId: organization.id, status: { in: ['ORDERED', 'COLLECTED', 'IN_PROGRESS'] } } });
  return <div className="space-y-5">
    <PageHeader title={ar ? 'الأشعة والتقارير' : 'Imaging & reports'} subtitle={ar ? `${pending} طلب تصوير بانتظار المعالجة. تُسجل التقارير النصية في ملف المريض.` : `${pending} imaging orders need attention. Text reports are recorded in the patient chart.`} />
    {orders.length ? <div className="space-y-3">{orders.map((order) => <Panel key={order.id}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-[12px] font-bold text-navy-900">{order.organizationPatient.patientProfile.user.name}</h2><p className="mt-1 break-words text-[10px] text-slate-600">{order.modality}{order.bodyPart ? ` · ${order.bodyPart}` : ''}{order.priority !== 'ROUTINE' ? ` · ${order.priority}` : ''}</p><p className="mt-1 text-[9px] text-slate-500">{ar ? 'ملف' : 'File'} <span dir="ltr">{order.organizationPatient.fileNumber}</span> · {ar ? 'الطبيب' : 'Doctor'}: {order.doctorProfile.user.name}</p><p className="mt-1 text-[9px] text-slate-400">{formatDateInZone(order.orderedAt, organization.timezone, locale)}{order.notes ? ` · ${order.notes}` : ''}</p></div><StatusBadge status={order.status} locale={locale} /></div>
      {order.results.length ? <div className="mt-3 space-y-2">{order.results.map((result) => <article key={result.id} className="grid gap-2 rounded-xl border border-slate-100 p-3 sm:grid-cols-2"><div><p className="text-[9px] font-bold text-slate-500">{ar ? 'النتائج' : 'Findings'}</p><p className="mt-1 whitespace-pre-wrap break-words text-[10px] leading-5 text-navy-900">{result.findings || '—'}</p></div><div><p className="text-[9px] font-bold text-slate-500">{ar ? 'الانطباع' : 'Impression'}</p><p className="mt-1 whitespace-pre-wrap break-words text-[10px] leading-5 text-navy-900">{result.impression || '—'}</p><time className="mt-2 block text-[8px] text-slate-400">{formatDateInZone(result.resultedAt, organization.timezone, locale)}</time></div></article>)}</div> : null}
      {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' ? <ImagingReportForm locale={locale} orderId={order.id} /> : null}
    </Panel>)}</div> : <EmptyState icon={<ScanLine className="h-5 w-5" />} title={ar ? 'لا توجد طلبات أشعة' : 'No imaging orders'} body={ar ? 'تظهر هنا طلبات التصوير التي يسجلها الأطباء للمؤسسة.' : 'Imaging orders created by this organization’s doctors appear here.'} />}
    {orders.length === 100 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض أحدث 100 طلب.' : 'Showing the latest 100 orders.'}</p> : null}
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] leading-5 text-amber-900">{ar ? 'رفع ملفات DICOM أو الصور الطبية يتطلب تكامل التخزين الطبي الآمن؛ هذه الشاشة تحفظ التقرير النصي وحالة الطلب فقط.' : 'DICOM and medical image uploads require a secure medical storage integration. This screen records text reports and order status only.'}</p>
  </div>;
}
