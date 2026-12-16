import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Building2, Check, HelpCircle, Info } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'الباقات والأسعار' : 'Plans & pricing',
    description:
      locale === 'ar'
        ? 'باقات توضيحية للمؤسسات الصحية. الأسعار المعروضة في هذه النسخة ليست عرضًا تجاريًا ولا تتم أي عملية دفع إلكتروني.'
        : 'Illustrative plans for healthcare organizations. Prices in this build are not a commercial offer and no online payment is processed.',
    path: '/pricing',
  });
}

const planFeatures: Record<string, { ar: string[]; en: string[] }> = {
  starter: {
    ar: ['مؤسسة واحدة وفرع واحد', 'إدارة المواعيد والأطباء', 'ملفات مرضى محلية', 'دعم عربي عبر التذاكر'],
    en: ['One organization, one branch', 'Appointments and doctor management', 'Local patient files', 'Arabic support via tickets'],
  },
  professional: {
    ar: ['فروع متعددة', 'أدوار وصلاحيات دقيقة', 'فواتير ومدفوعات يدوية', 'تقارير تشغيلية', 'سجل تدقيق للوصول'],
    en: ['Multiple branches', 'Precise roles and permissions', 'Invoices and manual payments', 'Operational reports', 'Access audit trail'],
  },
  enterprise: {
    ar: ['عدد أكبر من الفروع والمستخدمين', 'إعداد مؤسسي ومراجعة أمنية', 'دعم أولوية', 'اتفاقية مستوى خدمة (SLA)'],
    en: ['More branches and users', 'Enterprise setup and security review', 'Priority support', 'Service-level agreement (SLA)'],
  },
};

const plans = [
  { key: 'starter', name: 'Starter', nameAr: 'البداية', price: 49 },
  { key: 'professional', name: 'Professional', nameAr: 'الاحترافية', price: 129 },
  { key: 'enterprise', name: 'Enterprise', nameAr: 'المؤسسية', price: 299 },
];

export default async function PricingPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const faqs = [
    {
      q: ar ? 'هل الدفع الإلكتروني متاح؟' : 'Is online payment available?',
      a: ar
        ? 'لا. لا تتم أي عملية دفع إلكتروني. الفواتير والمدفوعات تُدار يدويًا من المؤسسة، والاشتراكات تُنسّق مع فريق المنصة.'
        : 'No. No online payment is processed. Organization invoices and payments are managed manually, and subscriptions are arranged with the NABD team.',
    },
    {
      q: ar ? 'هل الأسعار نهائية؟' : 'Are these prices final?',
      a: ar
        ? 'الأسعار المعروضة توضيحية لهذه النسخة، وليست عرضًا تجاريًا ملزمًا. أي اتفاق فعلي يُوثّق كتابيًا قبل التفعيل.'
        : 'Prices shown are illustrative for this build and are not a binding commercial offer. Any real agreement is documented in writing before activation.',
    },
    {
      q: ar ? 'هل بياناتنا منفصلة عن المؤسسات الأخرى؟' : 'Is our data isolated from other organizations?',
      a: ar
        ? 'نعم. كل مؤسسة في نطاق بيانات مستقل، والصلاحيات تُفحص على الخادم، والوصول يُسجَّل في سجل تدقيق.'
        : 'Yes. Each organization is its own data scope, authorization is enforced server-side, and access is written to an audit trail.',
    },
    {
      q: ar ? 'هل هناك فترة تجريبية؟' : 'Is there a trial?',
      a: ar
        ? 'لا نعلن عن فترة تجريبية آلية في هذه النسخة. يمكن مناقشة التهيئة والتجربة مع فريق المنصة ضمن طلب الانضمام.'
        : 'We do not advertise an automatic trial in this build. Setup and evaluation can be discussed with the NABD team as part of the application.',
    },
  ];

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'الباقات' : 'Plans'}
        title={
          ar ? (
            <>
              باقات تناسب
              <span className="text-blue-600"> كل مؤسسة.</span>
            </>
          ) : (
            <>
              Plans for
              <span className="text-blue-600"> every organization.</span>
            </>
          )
        }
        description={
          ar
            ? 'باقات شهرية توضيحية بالدولار الأمريكي. لا تتم أي عملية دفع في هذه النسخة، وأي اتفاق فعلي يُدار يدويًا.'
            : 'Illustrative monthly plans in USD. No payment is processed in this build, and any real agreement is handled manually.'
        }
      />

      <section className="mx-auto max-w-[1200px] px-6 py-12 sm:py-16">
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => {
            const features = planFeatures[plan.key] ?? planFeatures.starter;
            const highlighted = plan.key === 'professional';
            return (
              <article
                key={plan.key}
                className={`relative flex flex-col rounded-[26px] border bg-white p-6 shadow-card ${highlighted ? 'border-blue-300 ring-4 ring-blue-500/5' : 'border-line'}`}
              >
                {highlighted ? (
                  <span className="absolute -top-3 start-6 rounded-full bg-blue-600 px-3 py-1 text-[8.5px] font-bold text-white">
                    {ar ? 'للمؤسسات متعددة الفروع' : 'For multi-branch organizations'}
                  </span>
                ) : null}
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold text-navy-950">{ar ? plan.nameAr : plan.name}</h2>
                    <p className="text-[10px] text-slate-400">{ar ? plan.name : plan.nameAr}</p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Building2 className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-5 flex items-end gap-1">
                  <span className="tabular text-4xl font-extrabold text-navy-950">${plan.price}</span>
                  <span className="pb-1 text-[11px] text-slate-400">/ {ar ? 'شهريًا' : 'month'}</span>
                </p>
                <p className="mt-1 text-[8.5px] text-slate-400">{ar ? 'سعر توضيحي — غير ملزم' : 'Illustrative price — not binding'}</p>
                <ul className="mt-5 grid flex-1 gap-2.5">
                  {(ar ? features.ar : features.en).map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {feature}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/for-organizations#apply"
                  className={`mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full text-sm font-bold transition ${highlighted ? 'bg-navy-950 text-white hover:bg-blue-700' : 'border border-line bg-white text-navy-900 hover:bg-sand-50'}`}
                >
                  {ar ? 'اطلب الانضمام' : 'Apply to join'}
                  <Arrow className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-[20px] border border-amber-200/70 bg-amber-50/60 p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-[10px] leading-5 text-amber-800">
            {ar
              ? 'لا توجد بوابة دفع إلكتروني في المنصة. الفواتير والمدفوعات الخاصة بالمؤسسات تُدار يدويًا وتُسجَّل داخل النظام. الأسعار أعلاه توضيحية ولا تمثل عرضًا تجاريًا أو خصمًا أو فترة تجريبية.'
              : 'There is no online payment gateway. Organization invoices and payments are handled manually and recorded in the platform. The prices above are illustrative and do not represent a commercial offer, discount, or trial.'}
          </p>
        </div>

        <div className="mt-10 rounded-[26px] border border-line bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-950">
            <HelpCircle className="h-4 w-4 text-blue-500" />
            {ar ? 'أسئلة شائعة' : 'Frequently asked'}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {faqs.map((item) => (
              <div key={item.q} className="rounded-2xl bg-sand-50/70 p-4">
                <p className="text-xs font-bold text-navy-950">{item.q}</p>
                <p className="mt-1 text-[11px] leading-6 text-slate-500">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
