import type { Metadata } from 'next';
import { HeartHandshake } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'حقوق المريض' };

export default async function PatientRightsPage() {
  const locale = await getLocale();
  const rights =
    locale === 'ar'
      ? [
          ['الحق في الفهم', 'شرح واضح للتشخيص والخطة العلاجية والبدائل والمخاطر، بلغة تفهمها.'],
          ['الحق في الموافقة', 'لا علاج أو مشاركة سجل دون موافقتك المستنيرة. يمكنك السحب في أي وقت.'],
          ['الحق في الخصوصية', 'بياناتك لا تُشارك بين المؤسسات دون إذنك، وكل وصول يُسجَّل ويُراجع.'],
          ['الحق في الوصول', 'نسخة من سجلك الطبي، وتصحيح أي معلومة غير دقيقة.'],
          ['الحق في الرأي الثاني', 'طلب رأي طبيب آخر دون المساس بجودة الرعاية.'],
          ['الحق في الشكوى', 'تقديم شكوى والاطلاع على إجراءات معالجتها دون خوف من الانتقام.'],
        ]
      : [
          ['Right to understand', 'Clear explanation of diagnosis, treatment plan, alternatives, and risks, in a language you understand.'],
          ['Right to consent', 'No treatment or record sharing without informed consent. You may withdraw anytime.'],
          ['Right to privacy', 'Your data is not shared across organizations without permission, and every access is logged and reviewed.'],
          ['Right to access', 'A copy of your medical record and correction of inaccurate information.'],
          ['Right to a second opinion', 'Seek another doctor’s opinion without compromising care quality.'],
          ['Right to complain', 'File a complaint and see how it is handled, without fear of retaliation.'],
        ];

  return (
    <section className="mx-auto max-w-3xl px-6 py-14">
      <span className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 text-[10px] font-bold text-red-700 ring-1 ring-red-100">
        <HeartHandshake className="h-3.5 w-3.5" /> {locale === 'ar' ? 'ميثاق المريض' : 'Patient charter'}
      </span>
      <h1 className="mt-4 text-3xl font-extrabold text-navy-900">{locale === 'ar' ? 'حقوق المريض' : 'Patient rights'}</h1>
      <p className="mt-2 text-sm leading-7 text-slate-500">
        {locale === 'ar' ? 'حقوق غير قابلة للتفاوض، ومدمجة في تصميم المنصة.' : 'Non-negotiable rights, embedded in the platform design.'}
      </p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {rights.map(([title, body], index) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="text-[10px] font-extrabold text-blue-500">0{index + 1}</span>
            <h2 className="mt-1 text-sm font-bold text-navy-900">{title}</h2>
            <p className="mt-1.5 text-xs leading-6 text-slate-500">{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
