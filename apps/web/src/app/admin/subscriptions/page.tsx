import {
  CreditCard, TrendingUp, Building2, Wallet, Download, Check, Crown, Zap, ShieldCheck,
  ArrowLeft, ArrowRight, AlertCircle, ReceiptText,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { planCards } from '@/lib/demo-data';
import { formatMoney } from '@/lib/format';
import { cn } from '@nabd/ui-web';

const subscriptions = [
  { org: 'مركز نبض الطبي', plan: 'Professional', seats: 25, users: 22, mrr: 129, status: 'ACTIVE', renews: '2027-01-14' },
  { org: 'مستشفى راحة', plan: 'Enterprise', seats: 999, users: 84, mrr: 299, status: 'ACTIVE', renews: '2027-02-01' },
  { org: 'عيادة السلام التخصصية', plan: 'Professional', seats: 25, users: 11, mrr: 129, status: 'ACTIVE', renews: '2026-12-28' },
  { org: 'مختبر أمين الطبي', plan: 'Starter', seats: 5, users: 4, mrr: 49, status: 'ACTIVE', renews: '2027-01-09' },
  { org: 'مركز سكان للأشعة', plan: 'Starter', seats: 5, users: 3, mrr: 0, status: 'TRIAL', renews: '2026-12-24' },
  { org: 'عيادة الشفاء للطب الأسرة', plan: 'Trial', seats: 5, users: 2, mrr: 0, status: 'TRIAL', renews: '2026-12-18' },
];

const statusMeta: Record<string, { ar: string; en: string; tone: string }> = {
  ACTIVE: { ar: 'نشط', en: 'Active', tone: 'bg-emerald-50 text-emerald-700' },
  TRIAL: { ar: 'تجريبي', en: 'Trial', tone: 'bg-blue-50 text-blue-700' },
  PAST_DUE: { ar: 'متأخر', en: 'Past due', tone: 'bg-red-50 text-red-600' },
};

export default async function AdminSubscriptionsPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const mrr = subscriptions.filter((subscription) => subscription.status === 'ACTIVE').reduce((sum, subscription) => sum + subscription.mrr, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الاشتراكات والفوترة' : 'Subscriptions & billing'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'باقات المؤسسات، الإيراد الشهري المتكرر، والتجديدات القادمة.' : 'Organization plans, monthly recurring revenue, and upcoming renewals.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
          <Download className="h-4 w-4" /> {locale === 'ar' ? 'تصدير الفوترة' : 'Export billing'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'اشتراكات نشطة' : 'Active subscriptions', value: '41', icon: CreditCard, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'الإيراد الشهري' : 'MRR', value: formatMoney(mrr * 1000, 'YER', locale), icon: Wallet, tone: 'bg-navy-800 text-white' },
          { label: locale === 'ar' ? 'نمو شهري' : 'Monthly growth', value: '+7.8%', icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'تجارب تنتهي' : 'Trials ending', value: '2', icon: AlertCircle, tone: 'bg-amber-50 text-amber-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {planCards.map((plan) => {
          const Icon = plan.key === 'starter' ? Zap : plan.key === 'professional' ? Crown : ShieldCheck;
          return (
            <div key={plan.key} className={cn('relative rounded-2xl border bg-white p-5', plan.current ? 'border-navy-800 ring-2 ring-navy-800/10' : 'border-slate-200')}>
              {plan.current && <span className="absolute -top-2 end-4 rounded-full bg-navy-800 px-2.5 py-0.5 text-[8px] font-bold text-white">{locale === 'ar' ? 'الأكثر استخدامًا' : 'Most used'}</span>}
              <div className="flex items-center justify-between">
                <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', plan.key === 'professional' ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-500')}><Icon className="h-5 w-5" /></span>
                <div className="text-end">
                  <p className="text-lg font-extrabold text-navy-900">${plan.price}</p>
                  <p className="text-[8px] text-slate-400">{locale === 'ar' ? '/ شهريًا' : '/ month'}</p>
                </div>
              </div>
              <h2 className="mt-3 text-sm font-bold text-navy-900">{locale === 'ar' ? plan.nameAr : plan.name}</h2>
              <p className="text-[9px] text-slate-400">{locale === 'ar' ? `${plan.features.length} ميزات أساسية` : `${plan.features.length} core features`}</p>
              <div className="mt-3 grid gap-1.5">
                {plan.features.map((feature) => (
                  <p key={feature} className="flex items-center gap-1.5 text-[9px] text-slate-500"><Check className="h-3 w-3 text-emerald-500" /> {feature}</p>
                ))}
              </div>
              <button type="button" className={cn('mt-4 w-full rounded-xl py-2 text-[10px] font-bold', plan.current ? 'bg-navy-800 text-white' : 'border border-slate-200 text-navy-800 hover:bg-slate-50')}>
                {locale === 'ar' ? 'تعديل الباقة' : 'Edit plan'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><ReceiptText className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'اشتراكات المؤسسات' : 'Organization subscriptions'}</h2>
          <span className="text-[9px] text-slate-400">{subscriptions.length} {locale === 'ar' ? 'مؤسسة' : 'organizations'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-start text-[11px]">
            <thead className="bg-slate-50/70 text-[8px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الباقة' : 'Plan'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'المقاعد' : 'Seats'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">MRR</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'التجديد' : 'Renews'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subscriptions.map((subscription) => {
                const meta = statusMeta[subscription.status];
                return (
                  <tr key={subscription.org} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-slate-500"><Building2 className="h-3.5 w-3.5" /></span>
                        <span className="font-bold text-navy-900">{subscription.org}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-600">{subscription.plan}</span></td>
                    <td className="px-4 py-3 text-slate-500">{subscription.users} / {subscription.seats === 999 ? '∞' : subscription.seats}</td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{subscription.mrr ? `$${subscription.mrr}` : '—'}</td>
                    <td className="px-4 py-3 text-slate-500">{subscription.renews}</td>
                    <td className="px-4 py-3"><span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', meta.tone)}>{locale === 'ar' ? meta.ar : meta.en}</span></td>
                    <td className="px-4 py-3"><button type="button" className="flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[8px] font-bold text-navy-800 hover:bg-slate-50">{locale === 'ar' ? 'إدارة' : 'Manage'} <Arrow className="h-3 w-3" /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="text-[10px] font-bold text-amber-900">{locale === 'ar' ? 'بوابة الدفع غير مفعّلة' : 'Payment gateway not enabled'}</p>
            <p className="mt-0.5 text-[9px] leading-4 text-amber-800">{locale === 'ar' ? 'تُسجَّل الاشتراكات والتحصيل يدويًا حتى ربط مزود دفع معتمد.' : 'Subscriptions and collection are recorded manually until an approved payment provider is connected.'}</p>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-2xl border border-slate-200 bg-white p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          <div>
            <p className="text-[10px] font-bold text-navy-900">{locale === 'ar' ? 'تسعير عادل للمؤسسات الصغيرة' : 'Fair pricing for small organizations'}</p>
            <p className="mt-0.5 text-[9px] leading-4 text-slate-500">{locale === 'ar' ? 'الباقات الحالية تجريبية. سيتم اعتماد التسعير النهائي قبل الإطلاق التجاري.' : 'Current plans are demonstrative. Final pricing will be set before commercial launch.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
