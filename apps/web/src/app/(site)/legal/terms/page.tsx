import type { Metadata } from 'next';
import { FileText } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'شروط الاستخدام' };

export default async function TermsPage() {
  const locale = await getLocale();
  const items =
    locale === 'ar'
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
    <section className="mx-auto max-w-3xl px-6 py-14">
      <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
        <FileText className="h-3.5 w-3.5" /> {locale === 'ar' ? 'آخر تحديث: ديسمبر 2026' : 'Last updated: December 2026'}
      </span>
      <h1 className="mt-4 text-3xl font-extrabold text-navy-900">{locale === 'ar' ? 'شروط الاستخدام' : 'Terms of use'}</h1>
      <div className="mt-8 grid gap-4">
        {items.map(([title, body]) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-navy-900">{title}</h2>
            <p className="mt-2 text-xs leading-7 text-slate-500">{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
