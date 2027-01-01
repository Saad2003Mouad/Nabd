import Link from 'next/link';
import { Eye, Megaphone, MousePointerClick, Pencil, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { AdminActions } from '@/components/portal/admin-action';
import { AdminAdCreateForm, type AdvertiserOption } from '@/components/portal/admin-ad-create-form';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';
import { formatMoney } from '@/lib/format';

const statuses: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' },
  PENDING_REVIEW: { ar: 'بانتظار المراجعة', en: 'Pending review' },
  ACTIVE: { ar: 'نشطة', en: 'Active' },
  PAUSED: { ar: 'متوقفة', en: 'Paused' },
  REJECTED: { ar: 'مرفوضة', en: 'Rejected' },
  ENDED: { ar: 'منتهية', en: 'Ended' },
};

function cityOf(targeting: unknown) {
  if (!targeting || typeof targeting !== 'object' || Array.isArray(targeting)) return null;
  const value = (targeting as Record<string, unknown>).city;
  return typeof value === 'string' && value.trim() ? value : null;
}

export default async function AdminAdsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/ads', 'ads:manage');
  const [campaigns, pending, active, organizations, doctors] = await Promise.all([
    prisma.adCampaign.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        status: true,
        budget: true,
        spent: true,
        startsAt: true,
        endsAt: true,
        createdAt: true,
        targeting: true,
        organization: { select: { name: true, currency: true } },
        doctorProfile: { select: { user: { select: { name: true } } } },
        creatives: { select: { title: true, body: true }, orderBy: { createdAt: 'asc' }, take: 1 },
        _count: { select: { impressions: true, clicks: true } },
      },
    }),
    prisma.adCampaign.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.adCampaign.count({ where: { status: 'ACTIVE' } }),
    prisma.organization.findMany({ orderBy: { name: 'asc' }, take: 200, select: { id: true, name: true } }),
    prisma.doctorProfile.findMany({ orderBy: { createdAt: 'desc' }, take: 200, select: { id: true, user: { select: { name: true } } } }),
  ]);
  const advertisers: AdvertiserOption[] = [
    ...organizations.map((organization) => ({ organizationId: organization.id, doctorProfileId: null, label: `${organization.name} — ${ar ? 'مؤسسة' : 'Organization'}` })),
    ...doctors.map((doctor) => ({ organizationId: null, doctorProfileId: doctor.id, label: `${doctor.user.name} — ${ar ? 'طبيب' : 'Doctor'}` })),
  ];
  const canManage = hasPlatformPermission(admin, 'ads:manage');
  const totalImpressions = campaigns.reduce((sum, campaign) => sum + campaign._count.impressions, 0);
  const totalClicks = campaigns.reduce((sum, campaign) => sum + campaign._count.clicks, 0);
  const dateFormat = locale === 'ar' ? 'ar' : 'en';

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'مراجعة الإعلانات' : 'Advertisement review'}
        subtitle={
          ar
            ? 'راجع محتوى الحملة قبل اعتمادها. الحملات ومؤشرات الظهور والنقر مسجلة؛ ينبغي ألا تُستخدم بيانات صحية لاستهداف المرضى.'
            : 'Review the creative before approving a campaign. Campaigns and impression/click counts are recorded; health data must not be used for ad targeting.'
        }
      />
      {canManage ? <AdminAdCreateForm locale={locale} advertisers={advertisers} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={ar ? 'الحملات' : 'Campaigns'} value={campaigns.length} tone="blue" icon={<Megaphone className="h-4 w-4" />} />
        <StatCard label={ar ? 'بانتظار المراجعة' : 'Pending review'} value={pending} tone="amber" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label={ar ? 'نشطة' : 'Active'} value={active} tone="emerald" />
        <StatCard label={ar ? 'مرات الظهور / النقر' : 'Impressions / clicks'} value={`${totalImpressions} / ${totalClicks}`} tone="slate" icon={<Eye className="h-4 w-4" />} />
      </div>
      <Panel>
        {campaigns.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-start text-[10px]">
              <thead className="border-b border-slate-100 text-[9px] text-slate-400">
                <tr>
                  <th className="px-2 py-3 text-start">{ar ? 'الحملة' : 'Campaign'}</th>
                  <th className="px-2 py-3 text-start">{ar ? 'المحتوى الإعلاني' : 'Creative'}</th>
                  <th className="px-2 py-3 text-start">{ar ? 'الجهة المعلنة' : 'Advertiser'}</th>
                  <th className="px-2 py-3 text-start">{ar ? 'الميزانية / المصروف' : 'Budget / spent'}</th>
                  <th className="px-2 py-3 text-start">{ar ? 'الظهور' : 'Impressions'}</th>
                  <th className="px-2 py-3 text-start">{ar ? 'النقرات' : 'Clicks'}</th>
                  <th className="px-2 py-3 text-start">{ar ? 'الحالة' : 'Status'}</th>
                  <th className="px-2 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((campaign) => {
                  const status = statuses[campaign.status] ?? statuses.DRAFT;
                  const currency = campaign.organization?.currency ?? 'YER';
                  const creative = campaign.creatives[0];
                  const city = cityOf(campaign.targeting);
                  const actions = [];
                  if (campaign.status === 'PENDING_REVIEW') {
                    actions.push({ label: ar ? 'اعتماد' : 'Approve', labelEn: 'Approve', payload: { status: 'ACTIVE' }, tone: 'approve' as const });
                    actions.push({ label: ar ? 'رفض' : 'Reject', labelEn: 'Reject', payload: { status: 'REJECTED' }, tone: 'reject' as const, promptNote: true, promptLabel: ar ? 'سبب الرفض (مطلوب)' : 'Reason for rejection (required)' });
                  } else if (campaign.status === 'ACTIVE') {
                    actions.push({ label: ar ? 'إيقاف' : 'Pause', labelEn: 'Pause', payload: { status: 'PAUSED' }, tone: 'neutral' as const });
                  } else if (campaign.status === 'PAUSED') {
                    actions.push({ label: ar ? 'استئناف' : 'Resume', labelEn: 'Resume', payload: { status: 'ACTIVE' }, tone: 'approve' as const });
                  }
                  return (
                    <tr key={campaign.id}>
                      <td className="px-2 py-3">
                        <Link href={`/admin/ads/${campaign.id}`} className="font-bold text-navy-900 hover:text-blue-700">
                          {campaign.name}
                        </Link>
                        <p className="mt-1 text-[9px] text-slate-400">
                          {campaign.startsAt?.toLocaleDateString(dateFormat) ?? '—'} – {campaign.endsAt?.toLocaleDateString(dateFormat) ?? '—'}
                          {city ? ` · ${city}` : ''}
                        </p>
                      </td>
                      <td className="max-w-[280px] px-2 py-3 text-slate-600">
                        {creative ? (
                          <>
                            <p className="font-semibold text-slate-700">{creative.title}</p>
                            {creative.body ? <p className="mt-1 line-clamp-2 text-[9px] text-slate-400">{creative.body}</p> : null}
                          </>
                        ) : (
                          <span className="text-rose-600">{ar ? 'لا يوجد محتوى' : 'No creative'}</span>
                        )}
                      </td>
                      <td className="px-2 py-3 text-slate-600">
                        {campaign.organization?.name ?? campaign.doctorProfile?.user.name ?? (ar ? 'غير محدد' : 'Unassigned')}
                      </td>
                      <td className="px-2 py-3 text-slate-600">
                        {campaign.budget == null
                          ? '—'
                          : `${formatMoney(Number(campaign.budget), currency, locale)} / ${formatMoney(Number(campaign.spent), currency, locale)}`}
                      </td>
                      <td className="px-2 py-3 text-slate-600">{campaign._count.impressions.toLocaleString(dateFormat)}</td>
                      <td className="px-2 py-3 text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="h-3 w-3" />
                          {campaign._count.clicks.toLocaleString(dateFormat)}
                        </span>
                      </td>
                      <td className="px-2 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px]">{ar ? status.ar : status.en}</span>
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex flex-col items-end gap-1.5">
                          {canManage ? <AdminActions locale={locale} endpoint={`/api/v1/admin/ads/${campaign.id}`} actions={actions} /> : null}
                          <Link
                            href={`/admin/ads/${campaign.id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[9px] font-bold text-slate-600"
                          >
                            <Pencil className="h-3 w-3" />
                            {ar ? 'إدارة' : 'Manage'}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<Megaphone className="h-5 w-5" />}
            title={ar ? 'لا توجد حملات إعلانية مسجلة' : 'No advertising campaigns'}
            body={ar ? 'تظهر الحملات هنا بعد إنشائها من حساب المؤسسة أو الطبيب.' : 'Campaigns will appear after an organization or doctor creates one.'}
          />
        )}
      </Panel>
      <p className="text-[9px] leading-5 text-slate-400">
        {ar
          ? 'تعرض الأرقام مرات الظهور والنقر المسجلة في قاعدة البيانات؛ لا تمثل وحدها قياسًا موحدًا لفعالية الحملة أو مراجعة محتوى طبي. لا تُحذف الحملات ذات النشاط أو الإنفاق حفاظًا على السجل.'
          : 'Counts reflect impression and click records; they are not a complete performance measurement or medical-claims review. Campaigns with activity or spend are never hard-deleted, to preserve the record.'}
      </p>
    </div>
  );
}
