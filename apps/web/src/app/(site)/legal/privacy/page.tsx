import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'سياسة الخصوصية' : 'Privacy policy',
    description:
      locale === 'ar'
        ? 'كيف تتعامل منصة نبض مع بيانات الحساب، السجل الطبي، الموافقات، وسجلات التدقيق.'
        : 'How NABD handles account data, medical records, consent, and audit logs.',
    path: '/legal/privacy',
  });
}

export default async function PrivacyPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const sections = ar
    ? [
        { title: 'نطاق هذه السياسة', body: 'توضح هذه السياسة كيفية التعامل مع بيانات الحساب وطلبات الانضمام واستخدام منصة نبض.' },
        { title: 'البيانات التي نجمعها', body: 'نجمع بيانات الحساب التي تقدمها مثل الاسم والبريد ورقم الهاتف، وبيانات المؤسسة ضمن طلبات الانضمام، والبيانات التشغيلية اللازمة لإدارة الحساب والخدمات.' },
        { title: 'كيف نستخدم البيانات', body: 'لتشغيل الحجوزات، عرض السجل الطبي داخل المؤسسة المصرح لها، إدارة الموافقات، وإنتاج سجلات تدقيق. لا نبيع البيانات ولا نشاركها مع معلنين.' },
        { title: 'الوصول والموافقة', body: 'لا تُشارك بيانات السجل الطبي بين المؤسسات إلا بموافقة نشطة من المريض، وبحدود النطاق والمدة المحددين. يمكن سحب الموافقة في أي وقت.' },
        { title: 'الأمان', body: 'نستخدم جلسات HttpOnly، تشفير النقل TLS، عزل بيانات على مستوى المؤسسة، وفحوص صلاحيات على الخادم. التخزين السحابي الآمن يبقى معطلًا حتى تهيئة مفاتيحه.' },
        { title: 'حقوقك', body: 'يمكنك طلب الوصول إلى بياناتك أو تصحيحها أو حذف حسابك عبر قنوات التواصل الرسمية للمنصة.' },
      ]
    : [
        { title: 'Scope', body: 'This policy describes how NABD handles account information, organization applications, and platform usage data.' },
        { title: 'Data we collect', body: 'We collect account details you submit, such as name, email, and phone, organization details submitted with applications, and operational data needed to manage accounts and services.' },
        { title: 'How we use data', body: 'To operate bookings, display records within authorized organizations, manage consent, and produce audit logs. We do not sell data or share it with advertisers.' },
        { title: 'Access and consent', body: 'Records are not shared across organizations without active patient consent, limited by scope and duration. Consent can be revoked at any time.' },
        { title: 'Security', body: 'We use HttpOnly sessions, TLS in transit, tenant-scoped data, and server-side permission checks. Secure cloud storage remains disabled until keys are configured.' },
        { title: 'Your rights', body: 'You may request access, correction, or deletion of your account through the platform’s official contact channels.' },
      ];

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'آخر تحديث: ديسمبر 2026' : 'Last updated: December 2026'}
        title={ar ? 'سياسة الخصوصية' : 'Privacy policy'}
        description={
          ar
            ? 'نؤمن أن الخصوصية ليست ميزة إضافية، بل شرط أساسي لأي منصة صحية. هذه السياسة تشرح ما نجمعه، ولماذا، وكيف يبقى القرار بيدك.'
            : 'Privacy is not an add-on; it is a precondition for any health platform. This policy explains what we collect, why, and how the decision stays with you.'
        }
      />

      <section className="mx-auto max-w-[960px] px-6 py-12 sm:py-16">
        <div className="mb-6 flex items-start gap-2.5 rounded-[20px] border border-emerald-200/70 bg-emerald-50/60 p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="text-[10px] leading-5 text-emerald-900">
            {ar
              ? 'ملخص سريع: لا نبيع بيانات المرضى، ولا نشارك السجل الطبي بين المؤسسات دون موافقة نشطة، وكل وصول يُسجَّل في سجل تدقيق.'
              : 'Quick summary: we do not sell patient data, do not share medical records across organizations without active consent, and log every access in an audit trail.'}
          </p>
        </div>
        <div className="grid gap-3">
          {sections.map((section, index) => (
            <article key={section.title} className="rounded-[22px] border border-line bg-white p-5 shadow-card">
              <div className="flex items-baseline gap-3">
                <span className="tabular text-[10px] font-bold text-blue-400">{String(index + 1).padStart(2, '0')}</span>
                <h2 className="text-sm font-bold text-navy-950">{section.title}</h2>
              </div>
              <p className="mt-2 ps-7 text-xs leading-7 text-slate-500">{section.body}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
