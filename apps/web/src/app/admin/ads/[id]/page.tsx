import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Eye,
  FileText,
  Megaphone,
  MousePointerClick,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { hasPlatformPermission } from '@nabd/auth';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { formatMoney } from '@/lib/format';
import { PageHeader, Panel, StatCard } from '@/components/portal/ui';
import { AdminAdForm } from '@/components/portal/admin-ad-form';

export const dynamic = 'force-dynamic';

const statusLabels: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' },
  PENDING_REVIEW: { ar: 'بانتظار المراجعة', en: 'Pending review' },
  ACTIVE: { ar: 'نشطة', en: 'Active' },
  PAUSED: { ar: 'متوقفة', en: 'Paused' },
  REJECTED: { ar: 'مرفوضة', en: 'Rejected' },
  ENDED: { ar: 'منتهية', en: 'Ended' },
};

function targetingOf(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {} as Record<string, unknown>;
  return value as Record<string, unknown>;
}

export default async function AdminAdDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const admin = await requireAdmin(`/admin/ads/${id}`, 'ads:manage');

  const campaign = await prisma.adCampaign.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      status: true,
      budget: true,
      spent: true,
      startsAt: true,
      endsAt: true,
      targeting: true,
      createdAt: true,
      updatedAt: true,
      organization: { select: { name: true, currency: true, slug: true } },
      doctorProfile: { select: { user: { select: { name: true } } } },
      creatives: {
        select: { id: true, title: true, body: true, ctaUrl: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      },
      _count: { select: { impressions: true, clicks: true } },
    },
  });
  if (!campaign) notFound();

  const audit = await prisma.auditLog.findMany({
    where: { entity: 'AdCampaign', entityId: campaign.id },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      action: true,
      metadata: true,
      createdAt: true,
      actor: { select: { name: true } },
    },
  });

  const canManage = hasPlatformPermission(admin, 'ads:manage');
  const canDelete =
    canManage &&
    ['DRAFT', 'REJECTED'].includes(campaign.status) &&
    Number(campaign.spent) === 0 &&
    campaign._count.impressions === 0 &&
    campaign._count.clicks === 0;
  const status = statusLabels[campaign.status] ?? statusLabels.DRAFT;
  const currency = campaign.organization?.currency ?? 'YER';
  const targeting = targetingOf(campaign.targeting);
  const city = typeof targeting.city === 'string' ? targeting.city : '';
  const creative = campaign.creatives[0];
  const dateFormat = new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
    numberingSystem: 'latn',
  });
  const advertiser = campaign.organization?.name ?? campaign.doctorProfile?.user.name ?? (ar ? 'غير محدد' : 'Unassigned');
  const ctr = campaign._count.impressions > 0 ? (campaign._count.clicks / campaign._count.impressions) * 100 : null;
  const dateInput = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : '');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/ads" className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-500 transition hover:text-navy-900">
          <Arrow className="h-3.5 w-3.5 rotate-180" />
          {ar ? 'كل الحملات' : 'All campaigns'}
        </Link>
        <span className="font-latin text-[9px] uppercase tracking-[0.18em] text-slate-300">{campaign.id}</span>
      </div>

      <PageHeader
        title={campaign.name}
        subtitle={
          ar
            ? `المعلن: ${advertiser} · أُنشئت في ${dateFormat.format(campaign.createdAt)} · آخر تحديث ${dateFormat.format(campaign.updatedAt)}`
            : `Advertiser: ${advertiser} · Created ${dateFormat.format(campaign.createdAt)} · Updated ${dateFormat.format(campaign.updatedAt)}`
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={ar ? 'الحالة' : 'Status'} value={ar ? status.ar : status.en} tone={campaign.status === 'ACTIVE' ? 'emerald' : campaign.status === 'REJECTED' ? 'rose' : 'slate'} icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label={ar ? 'الميزانية' : 'Budget'} value={campaign.budget == null ? '—' : formatMoney(Number(campaign.budget), currency, locale)} tone="blue" icon={<Wallet className="h-4 w-4" />} hint={`${ar ? 'المصروف:' : 'Spent:'} ${formatMoney(Number(campaign.spent), currency, locale)}`} />
        <StatCard label={ar ? 'مرات الظهور' : 'Impressions'} value={campaign._count.impressions.toLocaleString('en-US')} tone="amber" icon={<Eye className="h-4 w-4" />} />
        <StatCard label={ar ? 'النقرات / CTR' : 'Clicks / CTR'} value={`${campaign._count.clicks.toLocaleString('en-US')}${ctr == null ? '' : ` · ${ctr.toFixed(1)}%`}`} tone="violet" icon={<MousePointerClick className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          {canManage ? (
            <Panel title={ar ? 'تعديل الحملة والمحتوى' : 'Edit campaign & creative'}>
              <AdminAdForm
                locale={locale}
                initial={{
                  id: campaign.id,
                  name: campaign.name,
                  status: campaign.status,
                  budget: campaign.budget == null ? '' : String(Number(campaign.budget)),
                  startsAt: dateInput(campaign.startsAt),
                  endsAt: dateInput(campaign.endsAt),
                  city,
                  title: creative?.title ?? '',
                  body: creative?.body ?? '',
                  canDelete,
                  canManage: true,
                }}
              />
            </Panel>
          ) : (
            <Panel title={ar ? 'تفاصيل الحملة' : 'Campaign details'}>
              <dl className="grid gap-3 text-[11px] sm:grid-cols-2">
                <div>
                  <dt className="text-[9px] font-bold text-slate-400">{ar ? 'المحتوى' : 'Creative'}</dt>
                  <dd className="mt-1 font-semibold text-navy-900">{creative?.title ?? '—'}</dd>
                  <dd className="mt-1 text-slate-500">{creative?.body ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-[9px] font-bold text-slate-400">{ar ? 'المدينة' : 'City'}</dt>
                  <dd className="mt-1 text-slate-600">{city || (ar ? 'كل المدن' : 'All cities')}</dd>
                </div>
              </dl>
              <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-[9px] leading-5 text-amber-700">
                {ar ? 'إدارة الحملات متاحة لمشرف المنصة فقط.' : 'Campaign management is restricted to platform super admins.'}
              </p>
            </Panel>
          )}

          <Panel title={ar ? 'سجل التدقيق' : 'Audit trail'}>
            {audit.length ? (
              <ol className="space-y-3">
                {audit.map((entry) => {
                  const meta = targetingOf(entry.metadata);
                  return (
                    <li key={entry.id} className="flex gap-3">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-400 ring-4 ring-blue-50" />
                      <div className="min-w-0 flex-1 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                        <p className="font-mono text-[9px] font-bold text-navy-800">{entry.action}</p>
                        <p className="mt-0.5 text-[9px] text-slate-400">
                          {dateFormat.format(entry.createdAt)}
                          {entry.actor?.name ? ` · ${entry.actor.name}` : ''}
                          {typeof meta.note === 'string' && meta.note ? ` · ${meta.note}` : ''}
                        </p>
                        {typeof meta.from === 'string' && typeof meta.to === 'string' ? (
                          <p className="mt-0.5 text-[8.5px] text-slate-400">
                            {meta.from} → {meta.to}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-[10px] text-slate-400">{ar ? 'لا توجد أحداث مسجلة بعد.' : 'No recorded events yet.'}</p>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title={ar ? 'معاينة الإعلان' : 'Ad preview'}>
            <div className="rounded-2xl border border-line bg-gradient-to-b from-sand-50 to-white p-3">
              <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sand-100 px-2 py-0.5 text-[8px] font-bold text-sand-700">
                    <Megaphone className="h-2.5 w-2.5" />
                    {ar ? 'إعلان ممول' : 'Sponsored'}
                  </span>
                  {city ? <span className="text-[8px] text-slate-400">{city}</span> : null}
                </div>
                <p className="mt-3 text-sm font-bold leading-6 text-navy-900">{creative?.title ?? (ar ? 'لا يوجد عنوان' : 'No title')}</p>
                <p className="mt-1 text-[10px] leading-5 text-slate-500">{creative?.body ?? (ar ? 'لا يوجد نص إعلاني.' : 'No ad body.')}</p>
                <span className="mt-3 inline-flex h-7 items-center rounded-lg bg-navy-900 px-3 text-[9px] font-bold text-white">
                  {ar ? 'اعرف المزيد' : 'Learn more'}
                </span>
              </div>
            </div>
            {creative?.ctaUrl ? (
              <p className="mt-3 flex items-center gap-1.5 truncate text-[9px] text-slate-400">
                <FileText className="h-3 w-3 shrink-0" />
                {creative.ctaUrl}
              </p>
            ) : null}
          </Panel>

          <Panel title={ar ? 'بيانات الحملة' : 'Campaign facts'}>
            <dl className="grid gap-2.5 text-[10px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <Users className="h-3 w-3" /> {ar ? 'المعلن' : 'Advertiser'}
                </dt>
                <dd className="text-end font-semibold text-navy-900">{advertiser}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <CalendarClock className="h-3 w-3" /> {ar ? 'تبدأ' : 'Starts'}
                </dt>
                <dd className="text-slate-600">{campaign.startsAt ? dateFormat.format(campaign.startsAt) : '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <CalendarClock className="h-3 w-3" /> {ar ? 'تنتهي' : 'Ends'}
                </dt>
                <dd className="text-slate-600">{campaign.endsAt ? dateFormat.format(campaign.endsAt) : '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <Megaphone className="h-3 w-3" /> {ar ? 'المحتوى' : 'Creatives'}
                </dt>
                <dd className="text-slate-600">{campaign.creatives.length}</dd>
              </div>
            </dl>
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[8.5px] leading-5 text-slate-400">
              {ar
                ? 'الحذف النهائي متاح فقط للمسودات أو المرفوضة التي لم تُسجّل أي إنفاق أو ظهور أو نقرات. الحملات النشطة تُوقف أو تُنهى للحفاظ على السجل.'
                : 'Hard deletion is available only for drafts or rejected campaigns with zero spend, impressions, and clicks. Active campaigns are paused or ended to preserve the record.'}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
