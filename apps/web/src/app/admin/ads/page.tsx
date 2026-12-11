import {
  Megaphone, Eye, MousePointerClick, Wallet, TrendingUp, AlertTriangle, CheckCircle2,
  Clock, ShieldCheck, XCircle, Search, Filter, Download,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { adCampaigns } from '@/lib/demo-data';
import { formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@nabd/ui-web';

const reviewQueue = [
  { id: 'ar1', org: 'عيادة الشفاء للطب الأسرة', title: 'فحص السكري المجاني', submitted: 'قبل ساعتين', status: 'PENDING_REVIEW' },
  { id: 'ar2', org: 'مركز سكان للأشعة', title: 'خصم 15% على السونار', submitted: 'قبل 5 ساعات', status: 'PENDING_REVIEW' },
  { id: 'ar3', org: 'مختبر أمين الطبي', title: 'سحب عينات منزلي', submitted: 'أمس', status: 'CHANGES_REQUESTED' },
];

export default async function AdminAdsPage() {
  const locale = await getLocale();
  const totalSpend = adCampaigns.reduce((sum, campaign) => sum + campaign.spent, 0);
  const totalImpressions = adCampaigns.reduce((sum, campaign) => sum + campaign.impressions, 0);
  const totalClicks = adCampaigns.reduce((sum, campaign) => sum + campaign.clicks, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الإعلانات' : 'Ads'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'مراجعة الحملات، مراقبة الإنفاق، وحماية تجربة المرضى من الادعاءات المضللة.' : 'Review campaigns, monitor spend, and protect patients from misleading claims.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
          <Download className="h-4 w-4" /> {locale === 'ar' ? 'تقرير الإعلانات' : 'Ads report'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'حملات نشطة' : 'Active campaigns', value: '12', icon: Megaphone, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'مشاهدات' : 'Impressions', value: formatNumber(totalImpressions, locale), icon: Eye, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'نقرات' : 'Clicks', value: formatNumber(totalClicks, locale), icon: MousePointerClick, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'الإنفاق' : 'Spend', value: formatMoney(totalSpend, 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><Megaphone className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'كل الحملات' : 'All campaigns'}</h2>
            <div className="relative ms-auto hidden w-48 sm:block">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              <input placeholder={locale === 'ar' ? 'بحث…' : 'Search…'} className="h-8 w-full rounded-lg bg-slate-50 ps-7 pe-2 text-[9px] outline-none" />
            </div>
            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[8px] font-bold text-slate-500"><Filter className="h-3 w-3" /> {locale === 'ar' ? 'فلترة' : 'Filter'}</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-start text-[11px]">
              <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحملة' : 'Campaign'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الميزانية' : 'Budget'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المنفق' : 'Spent'}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">CTR</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adCampaigns.map((campaign) => (
                  <tr key={campaign.id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <p className="font-bold text-navy-900">{campaign.name}</p>
                      <p className="text-[8px] text-slate-400">{campaign.type} · {locale === 'ar' ? 'مراجعة تلقائية' : 'Auto-reviewed'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatMoney(campaign.budget, 'YER', locale)}</td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{formatMoney(campaign.spent, 'YER', locale)}</td>
                    <td className="px-4 py-3 text-emerald-600">{((campaign.clicks / campaign.impressions) * 100).toFixed(1)}%</td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', campaign.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                        {campaign.status === 'ACTIVE' ? (locale === 'ar' ? 'نشطة' : 'Active') : (locale === 'ar' ? 'متوقفة' : 'Paused')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><Clock className="h-4 w-4 text-amber-500" /> {locale === 'ar' ? 'بانتظار المراجعة' : 'Awaiting review'}</h2>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">{reviewQueue.length}</span>
          </div>
          <div className="divide-y divide-slate-100">
            {reviewQueue.map((item) => (
              <div key={item.id} className="px-4 py-3">
                <p className="text-[10px] font-bold text-navy-900">{item.title}</p>
                <p className="text-[8px] text-slate-400">{item.org} · {item.submitted}</p>
                <div className="mt-2 flex gap-1.5">
                  <button type="button" className="flex-1 rounded-lg bg-emerald-50 py-1 text-[8px] font-bold text-emerald-700 hover:bg-emerald-100">{locale === 'ar' ? 'قبول' : 'Approve'}</button>
                  <button type="button" className="flex-1 rounded-lg bg-amber-50 py-1 text-[8px] font-bold text-amber-700 hover:bg-amber-100">{locale === 'ar' ? 'تعديل' : 'Changes'}</button>
                  <button type="button" className="flex-1 rounded-lg bg-red-50 py-1 text-[8px] font-bold text-red-600 hover:bg-red-100">{locale === 'ar' ? 'رفض' : 'Reject'}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { title: locale === 'ar' ? 'وسم واضح' : 'Clear labelling', body: locale === 'ar' ? 'كل إعلان يظهر بوسم «إعلان ممول» ولا يمكن إخفاؤه.' : 'Every ad shows a “Sponsored” label that cannot be hidden.', icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
          { title: locale === 'ar' ? 'منع الادعاءات' : 'No medical claims', body: locale === 'ar' ? 'لا وعود شفاء أو مقارنات مضللة أو ضغط على المريض.' : 'No cure promises, misleading comparisons, or patient pressure.', icon: ShieldCheck, tone: 'text-blue-600 bg-blue-50' },
          { title: locale === 'ar' ? 'فصل الترتيب' : 'Ranking separation', body: locale === 'ar' ? 'الإعلان لا يغيّر الترتيب العضوي أو التقييمات.' : 'Ads do not change organic ranking or ratings.', icon: TrendingUp, tone: 'text-navy-800 bg-slate-100' },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.tone}`}><card.icon className="h-4 w-4" /></span>
            <h2 className="mt-2 text-[11px] font-bold text-navy-900">{card.title}</h2>
            <p className="mt-0.5 text-[9px] leading-4 text-slate-400">{card.body}</p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[9px] leading-4 text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        {locale === 'ar' ? 'الإعلانات تخضع لمراجعة بشرية عند الاشتباه. يمكن إيقاف أي حملة فورًا عند ورود شكوى موثقة.' : 'Ads are human-reviewed when flagged. Any campaign can be paused immediately upon a verified complaint.'}
      </div>
    </div>
  );
}
