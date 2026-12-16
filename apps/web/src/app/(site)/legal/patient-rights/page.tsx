import type { Metadata } from 'next';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PageHero } from '@/components/site/page-hero';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'حقوق المريض' : 'Patient rights',
    description:
      locale === 'ar'
        ? 'حقوق المريض على منصة نبض: الفهم، الموافقة، الخصوصية، الوصول إلى السجل، الرأي الثاني، وتقديم الشكوى.'
        : 'Patient rights on NABD: understanding, consent, privacy, record access, second opinion, and complaints.',
    path: '/legal/patient-rights',
  });
}

export default async function PatientRightsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const rights = ar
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
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'ميثاق المريض' : 'Patient charter'}
        title={ar ? 'حقوق المريض' : 'Patient rights'}
        description={
          ar
            ? 'حقوق غير قابلة للتفاوض، ومدمجة في تصميم المنصة — من الموافقة والخصوصية إلى الوصول إلى السجل وتقديم الشكوى.'
            : 'Non-negotiable rights embedded in the platform design — from consent and privacy to record access and complaints.'
        }
      />

      <section className="mx-auto max-w-[1100px] px-6 py-12 sm:py-16">
        <div className="grid gap-3 sm:grid-cols-2">
          {rights.map(([title, body], index) => (
            <article key={title} className="group rounded-[22px] border border-line bg-white p-5 shadow-card transition hover:border-blue-200 hover:shadow-float">
              <span className="tabular text-[10px] font-extrabold text-blue-500">{String(index + 1).padStart(2, '0')}</span>
              <h2 className="mt-1.5 text-sm font-bold text-navy-950">{title}</h2>
              <p className="mt-1.5 text-xs leading-6 text-slate-500">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 rounded-[20px] border border-line bg-sand-50/60 p-4 text-[10px] leading-5 text-slate-500">
          {ar
            ? 'هذه الحقوق مبادئ تشغيلية للمنصة. في الحالات الطارئة، اتصل بخدمات الطوارئ المحلية مباشرة؛ نبض ليس بديلًا عن خدمات الطوارئ.'
            : 'These rights are operational principles for the platform. In an emergency, contact local emergency services directly; NABD is not a substitute for emergency care.'}
        </p>
      </section>
    </>
  );
}
