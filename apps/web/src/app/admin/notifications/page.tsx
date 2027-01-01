import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { PageHeader, Panel } from '@/components/portal/ui';
import { AdminNotificationCampaigns } from '@/components/portal/admin-notification-campaigns';

export default async function AdminNotificationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/notifications', 'notifications:manage');
  const campaigns = await prisma.notificationCampaign.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, title: true, body: true, audience: true, status: true, recipientCount: true, createdCount: true, createdAt: true },
  });
  return <div className="space-y-5">
    <PageHeader title={ar ? 'إشعارات المنصة' : 'Platform notifications'} subtitle={ar ? 'أرسل إعلاناً عاماً إلى مركز الإشعارات داخل التطبيق، مع سجل تدقيق وإرسال قابل للاستكمال على دفعات.' : 'Send a general announcement to users’ in-app notification center, with audit history and resumable batches.'} />
    <Panel><AdminNotificationCampaigns locale={locale} campaigns={campaigns.map((campaign) => ({ ...campaign, createdAt: campaign.createdAt.toISOString() }))} /></Panel>
  </div>;
}
