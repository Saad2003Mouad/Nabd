import { Eye, Megaphone, MousePointerClick, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';
import { formatMoney } from '@/lib/format';

const statuses: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' }, PENDING_REVIEW: { ar: 'بانتظار المراجعة', en: 'Pending review' }, ACTIVE: { ar: 'نشطة', en: 'Active' },
  PAUSED: { ar: 'متوقفة', en: 'Paused' }, REJECTED: { ar: 'مرفوضة', en: 'Rejected' }, ENDED: { ar: 'منتهية', en: 'Ended' },
};

export default async function AdminAdsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/ads');
  const [campaigns, pending, active] = await Promise.all([
    prisma.adCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: {
      id: true, name: true, status: true, budget: true, spent: true, startsAt: true, endsAt: true, createdAt: true,
      organization: { select: { name: true, currency: true } }, doctorProfile: { select: { user: { select: { name: true } } } },
      _count: { select: { impressions: true, clicks: true } },
    } }),
    prisma.adCampaign.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.adCampaign.count({ where: { status: 'ACTIVE' } }),
  ]);
  const canManage = admin.platformRole === 'SUPER_ADMIN';
  const totalImpressions = campaigns.reduce((sum, campaign) => sum + campaign._count.impressions, 0);
  const totalClicks = campaigns.reduce((sum, campaign) => sum + campaign._count.clicks, 0);

  return <div className="space-y-5">
    <PageHeader title={ar ? 'مراجعة الإعلانات' : 'Advertisement review'} subtitle={ar ? 'الحملات ومؤشرات الظهور والنقر المسجلة. ينبغي ألا يُستخدم أي سجل أو بيانات صحية لاستهداف المرضى.' : 'Recorded campaigns and impression/click counts. Patient records or health data must not be used for ad targeting.'} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label={ar ? 'الحملات' : 'Campaigns'} value={campaigns.length} tone="blue" icon={<Megaphone className="h-4 w-4" />} /><StatCard label={ar ? 'بانتظار المراجعة' : 'Pending review'} value={pending} tone="amber" icon={<ShieldCheck className="h-4 w-4" />} /><StatCard label={ar ? 'نشطة' : 'Active'} value={active} tone="emerald" /><StatCard label={ar ? 'مرات الظهور / النقر' : 'Impressions / clicks'} value={`${totalImpressions} / ${totalClicks}`} tone="slate" icon={<Eye className="h-4 w-4" />} /></div>
    <Panel>
      {campaigns.length ? <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-start text-[10px]"><thead className="border-b border-slate-100 text-[9px] text-slate-400"><tr><th className="px-2 py-3 text-start">{ar ? 'الحملة' : 'Campaign'}</th><th className="px-2 py-3 text-start">{ar ? 'الجهة المعلنة' : 'Advertiser'}</th><th className="px-2 py-3 text-start">{ar ? 'الميزانية / المصروف' : 'Budget / spent'}</th><th className="px-2 py-3 text-start">{ar ? 'الظهور' : 'Impressions'}</th><th className="px-2 py-3 text-start">{ar ? 'النقرات' : 'Clicks'}</th><th className="px-2 py-3 text-start">{ar ? 'الحالة' : 'Status'}</th><th className="px-2 py-3" /></tr></thead>
        <tbody className="divide-y divide-slate-100">{campaigns.map((campaign) => {
          const status = statuses[campaign.status] ?? statuses.DRAFT;
          const currency = campaign.organization?.currency ?? 'YER';
          const actions = [];
          if (campaign.status === 'PENDING_REVIEW') {
            actions.push({ label: ar ? 'اعتماد' : 'Approve', labelEn: 'Approve', payload: { status: 'ACTIVE' }, tone: 'approve' as const });
            actions.push({ label: ar ? 'رفض' : 'Reject', labelEn: 'Reject', payload: { status: 'REJECTED' }, tone: 'reject' as const, promptNote: true, promptLabel: ar ? 'سبب الرفض (مطلوب)' : 'Reason for rejection (required)' });
          } else if (campaign.status === 'ACTIVE') actions.push({ label: ar ? 'إيقاف' : 'Pause', labelEn: 'Pause', payload: { status: 'PAUSED' }, tone: 'neutral' as const });
          else if (campaign.status === 'PAUSED') actions.push({ label: ar ? 'استئناف' : 'Resume', labelEn: 'Resume', payload: { status: 'ACTIVE' }, tone: 'approve' as const });
          return <tr key={campaign.id}><td className="px-2 py-3"><p className="font-bold text-navy-900">{campaign.name}</p><p className="mt-1 text-[9px] text-slate-400">{campaign.startsAt?.toLocaleDateString(locale === 'ar' ? 'ar' : 'en') ?? '—'} – {campaign.endsAt?.toLocaleDateString(locale === 'ar' ? 'ar' : 'en') ?? '—'}</p></td><td className="px-2 py-3 text-slate-600">{campaign.organization?.name ?? campaign.doctorProfile?.user.name ?? (ar ? 'غير محدد' : 'Unassigned')}</td><td className="px-2 py-3 text-slate-600">{campaign.budget == null ? '—' : formatMoney(Number(campaign.budget), currency, locale)} / {formatMoney(Number(campaign.spent), currency, locale)}</td><td className="px-2 py-3 text-slate-600">{campaign._count.impressions.toLocaleString(locale === 'ar' ? 'ar' : 'en')}</td><td className="px-2 py-3 text-slate-600"><span className="inline-flex items-center gap-1"><MousePointerClick className="h-3 w-3" />{campaign._count.clicks.toLocaleString(locale === 'ar' ? 'ar' : 'en')}</span></td><td className="px-2 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[9px]">{ar ? status.ar : status.en}</span></td><td className="px-2 py-3">{canManage && actions.length ? <AdminActions locale={locale} endpoint={`/api/v1/admin/ads/${campaign.id}`} actions={actions} /> : null}</td></tr>;
        })}</tbody></table></div> : <EmptyState icon={<Megaphone className="h-5 w-5" />} title={ar ? 'لا توجد حملات إعلانية مسجلة' : 'No advertising campaigns'} body={ar ? 'تظهر الحملات هنا بعد إنشائها من حساب المؤسسة أو الطبيب.' : 'Campaigns will appear after an organization or doctor creates one.'} />}
    </Panel>
    <p className="text-[9px] leading-5 text-slate-400">{ar ? 'تعرض الأرقام مرات الظهور والنقر المسجلة في قاعدة البيانات؛ لا تمثل وحدها قياسًا موحدًا لفعالية الحملة أو مراجعة محتوى طبي.' : 'Counts reflect impression and click records; they are not a complete performance measurement or medical-claims review.'}</p>
  </div>;
}
