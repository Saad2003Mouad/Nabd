import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, ArrowLeft, ArrowRight, Building2, HelpCircle } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { planCards } from '@/lib/demo-data';

export const metadata: Metadata = { title: 'الباقات والأسعار' };

export default async function PricingPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-14 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{locale === 'ar' ? 'الباقات' : 'Plans'}</p>
          <h1 className="mt-2 text-3xl font-extrabold text-navy-900 sm:text-4xl">{locale === 'ar' ? 'باقات تناسب كل مؤسسة' : 'Plans for every organization'}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-500">
            {locale === 'ar'
              ? 'أسعار شهرية بالدولار الأمريكي. الأسعار المعروضة توضيحية في هذه النسخة التجريبية ولا تتم أي عملية دفع.'
              : 'Monthly prices in USD. Prices shown are illustrative in this demo build, and no payment is processed.'}
          </p>
          <div className="mt-4 inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
            <span className="rounded-full bg-white px-4 py-1.5 text-navy-900 shadow-sm">{locale === 'ar' ? 'شهري' : 'Monthly'}</span>
            <span className="px-4 py-1.5 text-slate-400">{locale === 'ar' ? 'سنوي (خصم 20%)' : 'Yearly (20% off)'}</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-12">
        <div className="grid gap-4 lg:grid-cols-3">
          {planCards.map((plan) => (
            <div key={plan.key} className={`relative flex flex-col rounded-3xl border bg-white p-6 ${plan.current ? 'border-navy-800 shadow-lg shadow-navy-900/10' : 'border-slate-200'}`}>
              {plan.current && (
                <span className="absolute -top-3 start-6 rounded-full bg-navy-800 px-3 py-1 text-[9px] font-bold text-white">{locale === 'ar' ? 'الأكثر اختيارًا' : 'Most popular'}</span>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-navy-900">{plan.name}</h2>
                  <p className="text-[11px] text-slate-400">{locale === 'ar' ? plan.nameAr : plan.name}</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-4 w-4" /></span>
              </div>
              <p className="mt-5 flex items-end gap-1">
                <span className="text-4xl font-extrabold text-navy-900">${plan.price}</span>
                <span className="pb-1 text-[11px] text-slate-400">/ {locale === 'ar' ? 'شهريًا' : 'month'}</span>
              </p>
              <ul className="mt-5 grid gap-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-xs text-slate-600">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {feature}
                  </li>
                ))}
              </ul>
              <Link
                href="/for-organizations#apply"
                className={`mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${plan.current ? 'bg-navy-800 text-white hover:bg-navy-900' : 'border border-slate-200 bg-white text-navy-800 hover:bg-slate-50'}`}
              >
                {locale === 'ar' ? 'ابدأ الآن' : 'Get started'} <Arrow className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><HelpCircle className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'أسئلة شائعة' : 'Frequently asked'}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {[
              { q: locale === 'ar' ? 'هل هناك فترة تجريبية؟' : 'Is there a trial?', a: locale === 'ar' ? 'نعم، 14 يومًا على أي باقة. لا تُطلب بطاقة في النسخة التجريبية.' : 'Yes, 14 days on any plan. No card is required in this demo build.' },
              { q: locale === 'ar' ? 'هل يمكنني تغيير الباقة؟' : 'Can I change plans?', a: locale === 'ar' ? 'يمكنك الترقية أو التخفيض في أي وقت، والتغيير يسري في الدورة التالية.' : 'Upgrade or downgrade anytime; changes apply the next billing cycle.' },
              { q: locale === 'ar' ? 'هل بياناتنا منفصلة؟' : 'Is our data isolated?', a: locale === 'ar' ? 'نعم. كل مؤسسة في نطاق بيانات مستقل، والصلاحيات تُفحص على الخادم.' : 'Yes. Each organization is its own data scope, with server-side authorization.' },
              { q: locale === 'ar' ? 'ماذا يشمل الدعم؟' : 'What does support include?', a: locale === 'ar' ? 'دعم عربي عبر البريد والتذاكر، وأولوية للباقات الأعلى.' : 'Arabic support via email and tickets, with priority on higher plans.' },
            ].map((item) => (
              <div key={item.q} className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold text-navy-900">{item.q}</p>
                <p className="mt-1 text-[11px] leading-6 text-slate-500">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
