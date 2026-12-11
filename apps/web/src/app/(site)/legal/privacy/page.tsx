import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'سياسة الخصوصية' };

export default async function PrivacyPage() {
  const locale = await getLocale();
  const sections =
    locale === 'ar'
      ? [
          { title: 'نطاق هذه السياسة', body: 'تنطبق على منصة نبض بنسختها التجريبية، وتوضح كيف نتعامل مع البيانات في بيئة التطوير. لا تُدخل بيانات مرضى حقيقية في هذه النسخة.' },
          { title: 'البيانات التي نجمعها', body: 'بيانات الحساب (الاسم، البريد، الهاتف)، بيانات المؤسسة، وبيانات الاستخدام اللازمة لتشغيل المنصة واختبارها. البيانات المعروضة في النسخة التجريبية وهمية.' },
          { title: 'كيف نستخدم البيانات', body: 'لتشغيل الحجوزات، عرض السجل الطبي داخل المؤسسة المصرح لها، إدارة الموافقات، وإنتاج سجلات تدقيق. لا نبيع البيانات ولا نشاركها مع معلنين.' },
          { title: 'الوصول والموافقة', body: 'لا تُشارك بيانات السجل الطبي بين المؤسسات إلا بموافقة نشطة من المريض، وبحدود النطاق والمدة المحددين. يمكن سحب الموافقة في أي وقت.' },
          { title: 'الأمان', body: 'نستخدم جلسات HttpOnly، تشفير النقل TLS، عزل بيانات على مستوى المؤسسة، وفحوص صلاحيات على الخادم. التخزين السحابي الآمن يبقى معطلًا حتى تهيئة مفاتيحه.' },
          { title: 'حقوقك', body: 'يمكنك طلب الوصول إلى بياناتك أو تصحيحها أو حذف حسابك. في النسخة التجريبية، تواصل معنا عبر البريد لإدارة طلبك.' },
        ]
      : [
          { title: 'Scope', body: 'This policy applies to the NABD demo platform and explains how data is handled in development. Do not enter real patient data in this build.' },
          { title: 'Data we collect', body: 'Account data (name, email, phone), organization data, and usage data required to run and test the platform. All demo data is fictional.' },
          { title: 'How we use data', body: 'To operate bookings, display records within authorized organizations, manage consent, and produce audit logs. We do not sell data or share it with advertisers.' },
          { title: 'Access and consent', body: 'Records are not shared across organizations without active patient consent, limited by scope and duration. Consent can be revoked at any time.' },
          { title: 'Security', body: 'We use HttpOnly sessions, TLS in transit, tenant-scoped data, and server-side permission checks. Secure cloud storage remains disabled until keys are configured.' },
          { title: 'Your rights', body: 'You may request access, correction, or deletion of your data. In the demo build, contact us by email to manage your request.' },
        ];

  return (
    <section className="mx-auto max-w-3xl px-6 py-14">
      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100">
        <ShieldCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'آخر تحديث: ديسمبر 2026' : 'Last updated: December 2026'}
      </span>
      <h1 className="mt-4 text-3xl font-extrabold text-navy-900">{locale === 'ar' ? 'سياسة الخصوصية' : 'Privacy policy'}</h1>
      <p className="mt-2 text-sm leading-7 text-slate-500">
        {locale === 'ar' ? 'نؤمن أن الخصوصية ليست ميزة إضافية، بل شرط أساسي لأي منصة صحية.' : 'Privacy is not an add-on; it is a precondition for any health platform.'}
      </p>
      <div className="mt-8 grid gap-5">
        {sections.map((section) => (
          <div key={section.title} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-navy-900">{section.title}</h2>
            <p className="mt-2 text-xs leading-7 text-slate-500">{section.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
