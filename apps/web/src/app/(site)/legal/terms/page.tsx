import type { Metadata } from 'next';
import { FileText } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'شروط الاستخدام' : 'Terms of use',
    description:
      locale === 'ar'
        ? 'شروط استخدام منصة نبض: طبيعة الخدمة، الحساب، الاستخدام المقبول، المواعيد، وحدود الخدمة.'
        : 'NABD terms of use: service nature, accounts, acceptable use, appointments, and service limits.',
    path: '/legal/terms',
  });
}

export default async function TermsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const items = ar
    ? [
        ['طبيعة الخدمة', 'نبض منصة رقمية تربط المرضى بمؤسسات الرعاية الصحية. المنصة لا تقدم تشخيصًا أو علاجًا مباشرًا، والعلاقة العلاجية تنشأ مع الطبيب المرخص.'],
        ['الحساب والمسؤولية', 'أنت مسؤول عن صحة بيانات حسابك وسرية كلمة المرور. لا يجوز مشاركة الحساب أو استخدامه للغير.'],
        ['الاستخدام المقبول', 'يُمنع إدخال بيانات غير دقيقة، انتحال هوية، محاولة الوصول غير المصرح، أو استخدام المنصة لأي غرض غير قانوني.'],
        ['المواعيد والإلغاء', 'تخضع سياسات الإلغاء وإعادة الجدولة لسياسة كل مؤسسة، وتظهر بوضوح قبل تأكيد الحجز.'],
        ['المحتوى والملكية', 'العلامة التجارية نبض وتصميمها ومحتواها مملوكة للمنصة. لا يجوز نسخها أو إعادة استخدامها دون إذن.'],
        ['حدود الخدمة', 'نبض منصة رقمية لإدارة الحسابات والوصول إلى خدمات الرعاية التي تعرضها المؤسسات. لا تقدم المنصة تشخيصًا أو علاجًا مباشرًا، ولا تُعد بديلًا عن استشارة طبيب مرخص.'],
      ]
    : [
        ['Nature of service', 'NABD connects patients with healthcare organizations. The platform does not provide direct diagnosis or treatment; the clinical relationship is with a licensed doctor.'],
        ['Accounts', 'You are responsible for your account accuracy and password confidentiality. Accounts may not be shared.'],
        ['Acceptable use', 'No inaccurate data, impersonation, unauthorized access attempts, or unlawful use.'],
        ['Appointments and cancellation', 'Cancellation and rescheduling follow each organization’s policy, shown clearly before confirmation.'],
        ['Content and ownership', 'The NABD brand, design, and content are owned by the platform and may not be reused without permission.'],
        ['Service limitations', 'NABD provides digital accounts and access to services listed by healthcare organizations. It does not diagnose or treat patients and is not a substitute for care from a licensed clinician.'],
      ];

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'آخر تحديث: ديسمبر 2026' : 'Last updated: December 2026'}
        title={ar ? 'شروط الاستخدام' : 'Terms of use'}
        description={
          ar
            ? 'شروط واضحة لاستخدام المنصة، تحدد طبيعة الخدمة ومسؤوليات الحساب وحدود ما تقدمه نبض.'
            : 'Clear terms for using the platform, defining the service, account responsibilities, and the limits of what NABD provides.'
        }
      />

      <section className="mx-auto max-w-[960px] px-6 py-12 sm:py-16">
        <div className="grid gap-3">
          {items.map(([title, body], index) => (
            <article key={title} className="rounded-[22px] border border-line bg-white p-5 shadow-card">
              <div className="flex items-baseline gap-3">
                <span className="tabular text-[10px] font-bold text-blue-400">{String(index + 1).padStart(2, '0')}</span>
                <h2 className="text-sm font-bold text-navy-950">{title}</h2>
              </div>
              <p className="mt-2 ps-7 text-xs leading-7 text-slate-500">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 flex items-start gap-2 rounded-[20px] border border-line bg-sand-50/60 p-4 text-[10px] leading-5 text-slate-500">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
          {ar
            ? 'في حال وجود تعارض بين هذه الشروط وسياسة مؤسسة معينة، تُطبَّق سياسة المؤسسة على تفاصيل خدماتها، وتبقى شروط المنصة سارية على استخدام الحساب.'
            : 'If these terms conflict with a specific organization policy, the organization policy applies to its service details, while the platform terms continue to govern account use.'}
        </p>
      </section>
    </>
  );
}
