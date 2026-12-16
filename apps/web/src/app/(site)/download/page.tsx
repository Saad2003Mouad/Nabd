import type { Metadata } from 'next';
import { AppDownloadSection } from '@/components/site/app-download-section';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'تطبيق نبض' : 'NABD patient app',
    description:
      locale === 'ar'
        ? 'حمّل نسخة المعاينة من تطبيق نبض للمريض على Android: مواعيد، سجل صحي، وتجربة عربية وإنجليزية.'
        : 'Download the Android preview of the NABD patient app: appointments, health record, and an Arabic/English experience.',
    path: '/download',
  });
}

export default async function DownloadPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';

  return (
    <>
      <AppDownloadSection locale={locale} />
      <section className="mx-auto grid max-w-[1100px] gap-6 px-6 py-12 sm:grid-cols-3 sm:py-16">
        {[
          { n: '01', title: ar ? 'نزّل ملف APK' : 'Download the APK', body: ar ? 'اضغط زر تحميل Android وانتظر اكتمال تنزيل الملف. هذه النسخة لأجهزة Android 64-بت.' : 'Choose Download Android APK and wait for the file. This preview supports 64-bit Android devices.' },
          { n: '02', title: ar ? 'افتح الملف' : 'Open the file', body: ar ? 'افتح الملف من إشعار التنزيلات أو مدير الملفات على هاتفك.' : 'Open the downloaded file from notifications or your file manager.' },
          { n: '03', title: ar ? 'ثبّت التطبيق' : 'Install the app', body: ar ? 'وافق على تثبيت التطبيقات من هذا المصدر إذا طلب Android ذلك، ثم افتح نبض.' : 'If Android asks, allow installs from this source, then open NABD.' },
        ].map((step) => (
          <article key={step.n} className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <p className="font-latin text-xs font-extrabold tracking-[0.18em] text-coral-500">{step.n}</p>
            <h2 className="mt-3 text-base font-bold text-navy-900">{step.title}</h2>
            <p className="mt-2 text-xs leading-6 text-slate-500">{step.body}</p>
          </article>
        ))}
      </section>
    </>
  );
}
