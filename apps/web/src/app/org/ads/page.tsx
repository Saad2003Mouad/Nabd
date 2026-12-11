import Link from 'next/link';
import {
  Megaphone, Plus, PlayCircle, PauseCircle, Eye, MousePointerClick, Wallet, TrendingUp,
  AlertCircle, Sparkles, ArrowLeft, ArrowRight, Target, BadgeCheck,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { adCampaigns } from '@/lib/demo-data';
import { formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@nabd/ui-web';

export default async function OrgAdsPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الإعلانات والوصول' : 'Ads & reach'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'حملات ممولة تظهر بوضوح كإعلان داخل دليل نبض — دون التأثير على الترتيب العضوي.' : 'Sponsored campaigns clearly labelled in the NABD directory — without affecting organic ranking.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900">
          <Plus className="h-4 w-4" /> {locale === 'ar' ? 'حملة جديدة' : 'New campaign'}
        </button>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-[10px] text-blue-800">
        <Sparkles className="mb-0.5 me-1 inline h-3.5 w-3.5" />
        {locale === 'ar' ? 'الإعلانات تُراجع قبل النشر وتُوسم دائمًا. لا يمكن الترويج لخدمة غير معتمدة أو ادعاءات علاجية غير مثبتة.' : 'Ads are reviewed before publishing and always labelled. Unapproved services or unproven medical claims cannot be promoted.'}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'حملات نشطة' : 'Active campaigns', value: '2', icon: Megaphone, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'مشاهدات' : 'Impressions', value: '166K', icon: Eye, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'نقرات' : 'Clicks', value: '5.6K', icon: MousePointerClick, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'الإنفاق' : 'Spend', value: formatMoney(1170000, 'YER', locale), icon: Wallet, tone: 'bg-amber-50 text-amber-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-3">
          {adCampaigns.map((campaign) => {
            const pct = Math.round((campaign.spent / campaign.budget) * 100);
            const ctr = ((campaign.clicks / campaign.impressions) * 100).toFixed(1);
            return (
              <article key={campaign.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', campaign.status === 'ACTIVE' ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400')}>
                      <Megaphone className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-bold text-navy-900">{campaign.name}</h2>
                        <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', campaign.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                          {campaign.status === 'ACTIVE' ? (locale === 'ar' ? 'نشطة' : 'Active') : (locale === 'ar' ? 'متوقفة' : 'Paused')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[9px] text-slate-400">{locale === 'ar' ? 'نوع الحملة' : 'Campaign type'}: {campaign.type}</p>
                    </div>
                  </div>
                  <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-navy-800 hover:bg-slate-50">
                    {campaign.status === 'ACTIVE' ? <PauseCircle className="h-3 w-3" /> : <PlayCircle className="h-3 w-3" />}
                    {campaign.status === 'ACTIVE' ? (locale === 'ar' ? 'إيقاف' : 'Pause') : (locale === 'ar' ? 'تشغيل' : 'Resume')}
                  </button>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[9px]">
                    <span className="text-slate-400">{locale === 'ar' ? 'الميزانية' : 'Budget'} {formatMoney(campaign.budget, 'YER', locale)}</span>
                    <span className="font-bold text-navy-900">{pct}% {locale === 'ar' ? 'مستخدم' : 'used'}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={cn('h-full rounded-full', pct > 80 ? 'bg-red-400' : 'bg-navy-800')} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-[8px] text-slate-400">{formatMoney(campaign.spent, 'YER', locale)} {locale === 'ar' ? 'منفق من' : 'spent of'} {formatMoney(campaign.budget, 'YER', locale)}</p>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-[9px]">
                  <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{locale === 'ar' ? 'مشاهدات' : 'Impressions'}</p><p className="mt-0.5 font-bold text-navy-900">{formatNumber(campaign.impressions, locale)}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">{locale === 'ar' ? 'نقرات' : 'Clicks'}</p><p className="mt-0.5 font-bold text-navy-900">{formatNumber(campaign.clicks, locale)}</p></div>
                  <div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-400">CTR</p><p className="mt-0.5 font-bold text-emerald-600">{ctr}%</p></div>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Target className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'استهداف الحملة' : 'Campaign targeting'}</h2>
            <div className="mt-2.5 space-y-1.5 text-[9px]">
              {[
                { label: locale === 'ar' ? 'المدينة' : 'City', value: locale === 'ar' ? 'صنعاء' : 'Sana’a' },
                { label: locale === 'ar' ? 'التخصص' : 'Specialty', value: locale === 'ar' ? 'طب الأسرة' : 'Family medicine' },
                { label: locale === 'ar' ? 'الفئة' : 'Audience', value: locale === 'ar' ? '27 — 55' : '27 — 55' },
                { label: locale === 'ar' ? 'الجهاز' : 'Device', value: locale === 'ar' ? 'الجوال وويب' : 'Mobile & web' },
              ].map((row) => (
                <div key={row.label} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-2">
                  <span className="text-slate-500">{row.label}</span><span className="font-bold text-navy-900">{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'معاينة الإعلان' : 'Ad preview'}</h2>
            <div className="mt-2.5 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[7px] font-bold text-amber-700">{locale === 'ar' ? 'إعلان ممول' : 'Sponsored'}</span>
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-xs font-extrabold text-navy-800">ن</span>
                <div>
                  <p className="text-[10px] font-bold text-navy-900">{locale === 'ar' ? 'مركز نبض الطبي' : 'NABD Medical Center'}</p>
                  <p className="text-[8px] text-slate-400">{locale === 'ar' ? 'طب الأسرة · حدة، صنعاء' : 'Family medicine · Hadda, Sana’a'}</p>
                </div>
              </div>
              <p className="mt-2 text-[8px] leading-4 text-slate-500">{locale === 'ar' ? 'فحص شامل مع استشاري في نفس اليوم. احجز الآن.' : 'Same-day comprehensive checkup with a consultant. Book now.'}</p>
              <button type="button" className="mt-2 w-full rounded-lg bg-navy-800 py-1.5 text-[8px] font-bold text-white">{locale === 'ar' ? 'احجز' : 'Book'}</button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[9px] leading-4 text-amber-900">{locale === 'ar' ? 'الفواتير الإعلانية منفصلة عن اشتراك المنصة وتُخصم من محفظة المؤسسة.' : 'Ad invoices are separate from the platform subscription and deducted from the organization wallet.'}</p>
          </div>

          <Link href="/for-organizations" className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-[9px] font-bold text-navy-800">
            {locale === 'ar' ? 'سياسة الإعلانات الطبية' : 'Medical advertising policy'} <Arrow className="h-3 w-3" />
          </Link>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <p className="flex items-center gap-1.5 text-[9px] text-slate-500"><TrendingUp className="h-3.5 w-3.5 text-blue-500" /> {locale === 'ar' ? 'متوسط تحويل الحملات: 3.8% — أعلى من متوسط المنصة (2.4%).' : 'Campaign conversion: 3.8% — above platform average (2.4%).'}</p>
        <button type="button" className="text-[9px] font-bold text-blue-600">{locale === 'ar' ? 'تقرير الإعلانات' : 'Ads report'}</button>
      </div>
    </div>
  );
}
