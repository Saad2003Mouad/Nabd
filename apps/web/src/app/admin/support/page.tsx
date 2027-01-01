import { LifeBuoy } from 'lucide-react';
import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

const statusLabels: Record<string, { ar: string; en: string }> = {
  OPEN: { ar: 'مفتوحة', en: 'Open' },
  IN_PROGRESS: { ar: 'قيد المعالجة', en: 'In progress' },
  WAITING: { ar: 'بانتظار الرد', en: 'Waiting' },
  RESOLVED: { ar: 'تم الحل', en: 'Resolved' },
  CLOSED: { ar: 'مغلقة', en: 'Closed' },
};
const priorityLabels: Record<string, { ar: string; en: string }> = {
  LOW: { ar: 'منخفضة', en: 'Low' },
  NORMAL: { ar: 'عادية', en: 'Normal' },
  HIGH: { ar: 'عالية', en: 'High' },
  URGENT: { ar: 'عاجلة', en: 'Urgent' },
};

export default async function AdminSupportPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/support', 'support:manage');
  const tickets = await prisma.supportTicket.findMany({
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    take: 100,
    select: {
      id: true, subject: true, description: true, status: true, priority: true, createdAt: true, updatedAt: true,
      requester: { select: { name: true, email: true } },
      organization: { select: { name: true } },
      assignedTo: { select: { name: true } },
    },
  });
  const canManage = hasPlatformPermission(admin, 'support:manage');

  return <div className="space-y-5">
    <PageHeader title={ar ? 'مركز الدعم' : 'Support center'} subtitle={ar ? 'طلبات الدعم المسجلة ومتابعة حالتها.' : 'Recorded support requests and their current status.'} />
    <Panel title={ar ? `${tickets.length} تذكرة حديثة` : `${tickets.length} recent tickets`}>
      {tickets.length ? <div className="divide-y divide-slate-100">{tickets.map((ticket) => {
        const status = statusLabels[ticket.status] ?? statusLabels.OPEN;
        const priority = priorityLabels[ticket.priority] ?? priorityLabels.NORMAL;
        return <article key={ticket.id} className="grid gap-3 py-4 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-[12px] font-bold text-navy-900">{ticket.subject}</h2><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] text-slate-600">{ar ? priority.ar : priority.en}</span><span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-blue-700">{ar ? status.ar : status.en}</span></div>
            <p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-slate-600">{ticket.description}</p>
            <p className="mt-2 text-[9px] text-slate-400">{ticket.requester.name} · {ticket.requester.email}{ticket.organization ? ` · ${ticket.organization.name}` : ''} · {formatDateInZone(ticket.createdAt, 'Asia/Aden', locale)}</p>
            {ticket.assignedTo ? <p className="mt-1 text-[9px] text-slate-400">{ar ? 'مسندة إلى' : 'Assigned to'}: {ticket.assignedTo.name}</p> : null}
          </div>
          {canManage ? <AdminActions locale={locale} endpoint={`/api/v1/admin/support/${ticket.id}`} actions={[
            ...(ticket.status === 'OPEN' ? [{ label: ar ? 'استلام' : 'Take', labelEn: 'Take', payload: { status: 'IN_PROGRESS' }, tone: 'approve' as const }] : []),
            ...(ticket.status === 'IN_PROGRESS' ? [{ label: ar ? 'انتظار العميل' : 'Wait for customer', labelEn: 'Wait for customer', payload: { status: 'WAITING' }, tone: 'neutral' as const }] : []),
            ...(['OPEN', 'IN_PROGRESS', 'WAITING'].includes(ticket.status) ? [{ label: ar ? 'تم الحل' : 'Resolve', labelEn: 'Resolve', payload: { status: 'RESOLVED' }, tone: 'approve' as const }] : []),
            ...(ticket.status === 'RESOLVED' ? [{ label: ar ? 'إغلاق' : 'Close', labelEn: 'Close', payload: { status: 'CLOSED' }, tone: 'neutral' as const }] : []),
          ]} /> : null}
        </article>;
      })}</div> : <EmptyState icon={<LifeBuoy className="h-5 w-5" />} title={ar ? 'لا توجد تذاكر دعم' : 'No support tickets'} body={ar ? 'ستظهر هنا الطلبات التي يرسلها المستخدمون.' : 'Support requests submitted by users will appear here.'} />}
    </Panel>
    {tickets.length === 100 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض آخر 100 تذكرة. استخدم التصفية في قاعدة البيانات عند الحاجة إلى سجل أقدم.' : 'Showing the latest 100 tickets.'}</p> : null}
  </div>;
}
