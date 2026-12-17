import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseMedical,
  Building2,
  Check,
  HelpCircle,
  Info,
  Landmark,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'الباقات والأسعار' : 'Plans & pricing',
    description:
      locale === 'ar'
        ? 'اشتراكات نبض للمؤسسات الصحية: عيادة فردية، عيادة، مركز طبي، ومستشفى/مؤسسة كبيرة. الأسعار توضيحية والدفع يدوي، دون عمولة على المواعيد.'
        : 'NABD subscriptions for healthcare organizations: Solo Practice, Clinic, Medical Center, and Hospital/Enterprise. Prices are illustrative, billing is manual, and there is no per-appointment commission.',
    path: '/pricing',
  });
}

const plans = [
  {
    key: 'solo',
    nameAr: 'عيادة طبيب واحد',
    nameEn: 'Solo Practice',
    price: 29,
    icon: Stethoscope,
    badgeAr: 'للطبيب صاحب العيادة',
    badgeEn: 'For a doctor-owned clinic',
    featuresAr: [
      'مؤسسة واحدة (عيادة مستقلة) وفرع رئيسي',
      'ملف مهني واحد للطبيب مع ارتباطه بمؤسسات أخرى',
      'خدمات وأسعار ومدد يحددها الطبيب',
      'جدول عمل واعتماد إلكتروني',
      'حجز المرضى عبر الموقع',
    ],
    featuresEn: [
      'One organization (independent clinic) with a main branch',
      'One doctor profile that can link to other organizations',
      'Services, prices, and durations you define',
      'Schedule and electronic approval flow',
      'Patient booking through the website',
    ],
  },
  {
    key: 'clinic',
    nameAr: 'عيادة / مجمع عيادات',
    nameEn: 'Clinic',
    price: 79,
    icon: Building2,
    badgeAr: 'الأكثر ملاءمة للعيادات',
    badgeEn: 'Best fit for clinics',
    featuresAr: [
      'فروع متعددة وأقسام',
      'دعوة أطباء مسجلين على نبض وربطهم بخدمات محددة',
      'اعتماد جداول الأطباء ومنع تعارض المواعيد عبر كل مواقع الطبيب',
      'أدوار وصلاحيات للفريق (استقبال، طبيب، محاسب)',
      'فواتير ومدفوعات يدوية وسجل تدقيق',
    ],
    featuresEn: [
      'Multiple branches and departments',
      'Invite existing NABD doctors and authorize specific services',
      'Approve doctor schedules and prevent cross-location conflicts',
      'Team roles and permissions (reception, doctor, accountant)',
      'Manual invoices and payments with audit trail',
    ],
  },
  {
    key: 'center',
    nameAr: 'مركز طبي متخصص',
    nameEn: 'Medical Center',
    price: 149,
    icon: BriefcaseMedical,
    badgeAr: 'للمراكز متعددة التخصصات',
    badgeEn: 'For multi-specialty centers',
    featuresAr: [
      'كل ما في باقة العيادة',
      'أقسام وتخصصات وخدمات أوسع',
      'إدارة أطباء زائرين بعدة مواقع عمل',
      'تقارير تشغيلية ومراجعة جودة',
      'إدارة مخزون ومختبر وأشعة (حسب تفعيل الوحدات)',
    ],
    featuresEn: [
      'Everything in Clinic',
      'Broader departments, specialties, and services',
      'Manage visiting doctors across multiple locations',
      'Operational reports and quality review',
      'Inventory, lab, and imaging management (as modules are enabled)',
    ],
  },
  {
    key: 'hospital',
    nameAr: 'مستشفى / مؤسسة كبيرة',
    nameEn: 'Hospital / Enterprise',
    price: null,
    icon: Landmark,
    badgeAr: 'اتفاق مخصص',
    badgeEn: 'Tailored agreement',
    featuresAr: [
      'فروع وأقسام وفرق كبيرة',
      'مراجعة أمنية وإعداد مؤسسي',
      'دعم أولوية واتفاقية مستوى خدمة',
      'ربط الأطباء عبر عدة مستشفيات بحساب مهني واحد',
      'تسعير توضيحي يُحدد كتابيًا بعد التقييم',
    ],
    featuresEn: [
      'Large branch, department, and team structure',
      'Security review and enterprise setup',
      'Priority support and service-level agreement',
      'Doctors linked across hospitals under one professional account',
      'Illustrative pricing agreed in writing after assessment',
    ],
  },
];

export default async function PricingPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const faqs = [
    {
      q: ar ? 'من يدفع اشتراك نبض؟' : 'Who pays for the NABD subscription?',
      a: ar
        ? 'المؤسسة الصحية (المستشفى أو المركز أو العيادة) هي صاحبة الاشتراك. الطبيب يملك حسابًا مهنيًا واحدًا مجانيًا للانضمام إلى عدة مؤسسات؛ لا يدفع اشتراكًا منفصلًا لكل مستشفى يعمل فيه.'
        : 'The healthcare organization (hospital, center, or clinic) holds the subscription. A doctor keeps one free professional account and can affiliate with multiple organizations — no separate subscription per hospital.',
    },
    {
      q: ar ? 'هل توجد عمولة على كل موعد؟' : 'Is there a per-appointment commission?',
      a: ar
        ? 'لا. نموذج التسعير الحالي قائم على اشتراك المؤسسة دون عمولة على المواعيد في هذه المرحلة. الأسعار توضيحية وقابلة للمراجعة قبل أي اتفاق.'
        : 'No. The current model is an organization subscription with no per-appointment commission at this stage. Prices are illustrative and reviewed before any agreement.',
    },
    {
      q: ar ? 'هل الدفع الإلكتروني متاح؟' : 'Is online payment available?',
      a: ar
        ? 'لا. لا توجد بوابة دفع إلكتروني في هذه النسخة. فواتير اشتراك المؤسسة تُدار يدويًا، ومدفوعات المرضى للخدمات تُسجَّل يدويًا في المؤسسة دون خصم تلقائي.'
        : 'No. There is no online payment gateway in this build. Organization subscription invoices are handled manually, and patient service payments are recorded manually by the organization with no automatic charge.',
    },
    {
      q: ar ? 'ما الفرق بين خدمات المؤسسات وخدمات المرضى؟' : 'How do organization services differ from patient services?',
      a: ar
        ? 'نبض للمؤسسات هو نظام SaaS لإدارة الفروع والأقسام والخدمات والأطباء والجداول والاعتمادات. أما البحث عن طبيب وحجز المواعيد للمرضى فمجاني، ويُحدد فيه المؤسسة والفرع والطبيب والخدمة بشكل صريح.'
        : 'NABD for organizations is a SaaS platform to manage branches, departments, services, doctors, schedules, and approvals. Patient search and booking are free, and every appointment specifies the organization, branch, doctor, and service explicitly.',
    },
    {
      q: ar ? 'هل تستخدم الإعلانات أو الترويج بيانات المرضى الصحية؟' : 'Do ads or promotion use patient health data?',
      a: ar
        ? 'لا. أي ترويج اختياري للمؤسسة أو خدماتها لا يعتمد على بيانات صحية فردية للمرضى، ولا تُستخدم سجلاتهم أو تشخيصاتهم لأغراض تسويقية.'
        : 'No. Any optional promotion of an organization or its services never uses individual patient health data, records, or diagnoses for marketing.',
    },
    {
      q: ar ? 'هل الأسعار نهائية؟' : 'Are these prices final?',
      a: ar
        ? 'الأسعار المعروضة توضيحية لهذه النسخة وليست عرضًا تجاريًا ملزمًا ولا تشمل وعودًا بفترة تجريبية آلية. أي اتفاق فعلي يُوثَّق كتابيًا قبل التفعيل.'
        : 'Prices shown are illustrative for this build, not a binding commercial offer, and do not imply an automatic trial. Any real agreement is documented in writing before activation.',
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
              اشتراك للمؤسسة،
              <span className="text-blue-600"> وحساب مهني واحد للطبيب.</span>
            </>
          ) : (
            <>
              One subscription per organization,
              <span className="text-blue-600"> one professional account per doctor.</span>
            </>
          )
        }
        description={
          ar
            ? 'باقات شهرية توضيحية بالدولار الأمريكي حسب حجم المؤسسة. الاشتراك للمؤسسة، والطبيب لا يدفع لكل مستشفى على حدة، ولا توجد عمولة على المواعيد في هذه المرحلة.'
            : 'Illustrative monthly plans in USD by organization size. The subscription belongs to the organization, doctors never pay per hospital, and there is no per-appointment commission at this stage.'
        }
      />

      <section className="mx-auto max-w-[1280px] px-6 py-12 sm:py-16">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const Icon = plan.icon;
            const highlighted = plan.key === 'clinic';
            return (
              <article
                key={plan.key}
                className={`relative flex flex-col rounded-[26px] border bg-white p-6 shadow-card ${highlighted ? 'border-blue-300 ring-4 ring-blue-500/5' : 'border-line'}`}
              >
                {highlighted ? (
                  <span className="absolute -top-3 start-6 rounded-full bg-blue-600 px-3 py-1 text-[8.5px] font-bold text-white">
                    {ar ? plan.badgeAr : plan.badgeEn}
                  </span>
                ) : null}
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold text-navy-950">{ar ? plan.nameAr : plan.nameEn}</h2>
                    <p className="text-[10px] text-slate-400">{ar ? plan.nameEn : plan.nameAr}</p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                {plan.price !== null ? (
                  <>
                    <p className="mt-5 flex items-end gap-1">
                      <span className="tabular text-4xl font-extrabold text-navy-950">${plan.price}</span>
                      <span className="pb-1 text-[11px] text-slate-400">/ {ar ? 'شهريًا' : 'month'}</span>
                    </p>
                    <p className="mt-1 text-[8.5px] text-slate-400">{ar ? 'سعر توضيحي — غير ملزم' : 'Illustrative price — not binding'}</p>
                  </>
                ) : (
                  <>
                    <p className="mt-5 text-xl font-extrabold text-navy-950">{ar ? 'تسعير مخصص' : 'Tailored pricing'}</p>
                    <p className="mt-1 text-[8.5px] text-slate-400">{ar ? 'يُحدَّد كتابيًا بعد تقييم الاحتياج' : 'Agreed in writing after needs assessment'}</p>
                  </>
                )}
                <ul className="mt-5 grid flex-1 gap-2.5">
                  {(ar ? plan.featuresAr : plan.featuresEn).map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-xs text-slate-600">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {feature}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/join?path=organization"
                  className={`mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full text-sm font-bold transition ${highlighted ? 'bg-navy-950 text-white hover:bg-blue-700' : 'border border-line bg-white text-navy-900 hover:bg-sand-50'}`}
                >
                  {ar ? 'سجّل مؤسستك' : 'Register your organization'}
                  <Arrow className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>

        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-[20px] border border-emerald-200/70 bg-emerald-50/60 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="text-[10px] leading-5 text-emerald-900">
              {ar
                ? 'الطبيب لا يدفع اشتراكًا لكل مستشفى: حسابه المهني وترخيصه الموثق يبقيان واحدًا، وكل مؤسسة مرتبط بها تدير اشتراكها الخاص وخدماتها وجداولها واعتماداتها. المواعيد تُحجز باسم مؤسسة وفرع وطبيب وخدمة محددين.'
                : 'Doctors never pay per hospital: their professional account and verified licence stay single, while each affiliated organization manages its own subscription, services, schedules, and approvals. Appointments are always tied to a specific organization, branch, doctor, and service.'}
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-[20px] border border-amber-200/70 bg-amber-50/60 p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[10px] leading-5 text-amber-800">
              {ar
                ? 'لا توجد بوابة دفع إلكتروني في المنصة، ولا عمولة على المواعيد. الأسعار أعلاه توضيحية ولا تمثل عرضًا تجاريًا ملزمًا أو خصمًا أو فترة تجريبية، والترويج الاختياري لا يستخدم بيانات المرضى الصحية.'
                : 'There is no online payment gateway and no per-appointment commission. Prices above are illustrative and not a binding commercial offer, discount, or trial, and optional promotion never uses patient health data.'}
            </p>
          </div>
        </div>

        <div className="mt-10 rounded-[26px] border border-line bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-950">
            <HelpCircle className="h-4 w-4 text-blue-500" />
            {ar ? 'أسئلة شائعة' : 'Frequently asked'}
          </h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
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
