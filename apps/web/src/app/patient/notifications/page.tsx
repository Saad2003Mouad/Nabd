import Link from 'next/link';
import { Bell, CalendarClock, MessageSquare, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { MarkAllReadButton, MarkReadButton } from '@/components/portal/notification-actions';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

const ICONS = {
  APPOINTMENT_REMINDER: CalendarClock,
  MESSAGE: MessageSquare,
  CONSENT: ShieldCheck,
} as const;

export default async function PatientNotificationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user } = await requirePatient('/patient/notifications');

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { organization: { select: { name: true, timezone: true } } },
  });
  const unread = notifications.filter((item) => !item.readAt).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الإشعارات' : 'Notifications'}
        subtitle={ar ? `${unread} غير مقروء من أصل ${notifications.length} إشعار.` : `${unread} unread of ${notifications.length} notifications.`}
        action={unread ? <MarkAllReadButton locale={locale} /> : undefined}
      />

      <Panel>
        {notifications.length ? (
          <div className="space-y-2">
            {notifications.map((item) => {
              const Icon = ICONS[item.type as keyof typeof ICONS] ?? Bell;
              const href = typeof item.data === 'object' && item.data && 'href' in item.data ? String((item.data as { href?: unknown }).href ?? '') : '';
              return (
                <article key={item.id} className={`rounded-xl border p-3.5 ${item.readAt ? 'border-slate-100 bg-white' : 'border-blue-100 bg-blue-50/40'}`}>
                  <div className="flex items-start gap-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.readAt ? 'bg-slate-50 text-slate-400' : 'bg-blue-100 text-blue-600'}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-extrabold text-navy-900">{item.title}</p>
                        {!item.readAt ? <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> : null}
                      </div>
                      <p className="mt-1 text-[10px] leading-5 text-slate-600">{item.body}</p>
                      <p className="mt-1.5 text-[9px] text-slate-400">
                        {item.organization?.name ? `${item.organization.name} · ` : ''}
                        {formatDateInZone(item.createdAt, item.organization?.timezone || 'Asia/Aden', locale)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      {!item.readAt ? <MarkReadButton id={item.id} locale={locale} /> : null}
                      {href ? <Link href={href} className="text-[9px] font-bold text-blue-600">{ar ? 'فتح' : 'Open'}</Link> : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={<Bell className="h-5 w-5" />} title={ar ? 'لا توجد إشعارات' : 'No notifications'} body={ar ? 'ستظهر هنا تذكيرات المواعيد والرسائل الجديدة.' : 'Appointment reminders and new messages will appear here.'} />
        )}
      </Panel>
    </div>
  );
}
