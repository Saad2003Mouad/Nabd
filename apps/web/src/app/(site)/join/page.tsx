import type { Metadata } from 'next';
import Link from 'next/link';
import { User, Building2, Stethoscope, ArrowLeft, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { PatientRegisterForm } from '@/components/auth/patient-register-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'انضم إلى نبض' : 'Join NABD',
    description:
      locale === 'ar'
        ? 'أنشئ حساب مريض مجانيًا، أو ابدأ مسار اعتماد طبيب أو مؤسسة صحية على منصة نبض.'
        : 'Create a free patient account, or start the verification path for a doctor or healthcare organization on NABD.',
    path: '/join',
  });
}

export default async function JoinPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto max-w-[1240px] px-6 py-12 sm:py-16">
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 rtl:tracking-normal">{locale === 'ar' ? 'انضم إلى نبض' : 'Join NABD'}</p>
          <h1 className="display-xl title-gradient mt-2 text-3xl sm:text-[2.4rem]">
            {locale === 'ar' ? 'ابدأ رحلتك الصحية… أو وسّع مؤسستك.' : 'Start your care journey — or grow your organization.'}
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-7 text-slate-500">
            {locale === 'ar'
              ? 'حساب واحد يفتح لك بوابة المريض. وإذا كنت طبيبًا أو مؤسسة، فلدينا مسار اعتماد منفصل يحفظ الحقوق والصلاحيات.'
              : 'One account unlocks the patient portal. If you are a doctor or organization, a separate verification path protects rights and permissions.'}
          </p>

          <div className="mt-6 grid gap-3">
            <div className="rounded-2xl border border-navy-800 bg-navy-800 p-4 text-white">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-blue-200" />
                <p className="text-xs font-bold">{locale === 'ar' ? 'مريض' : 'Patient'}</p>
                <span className="ms-auto rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold">{locale === 'ar' ? 'مجاني دائمًا' : 'Always free'}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-6 text-blue-100/80">{locale === 'ar' ? 'احجز، اطلع على سجلك، وأدر موافقاتك.' : 'Book, view your record, and manage consent.'}</p>
            </div>
            <Link href="/for-doctors" className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Stethoscope className="h-4 w-4" /></span>
              <div className="flex-1">
                <p className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'طبيب' : 'Doctor'}</p>
                <p className="text-[10px] text-slate-500">{locale === 'ar' ? 'ملف مهني موحد واعتماد' : 'Unified professional profile'}</p>
              </div>
              <Arrow className="h-4 w-4 text-slate-300 transition group-hover:text-blue-500" />
            </Link>
            <Link href="/for-organizations" className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-300">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-4 w-4" /></span>
              <div className="flex-1">
                <p className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'مؤسسة صحية' : 'Healthcare organization'}</p>
                <p className="text-[10px] text-slate-500">{locale === 'ar' ? 'فروع، أطباء، ومواعيد' : 'Branches, doctors, and bookings'}</p>
              </div>
              <Arrow className="h-4 w-4 text-slate-300 transition group-hover:text-blue-500" />
            </Link>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="flex items-center gap-2 text-[11px] font-bold text-navy-900"><ShieldCheck className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'خصوصية من اليوم الأول' : 'Privacy from day one'}</p>
            <ul className="mt-2 grid gap-1.5">
              {[
                locale === 'ar' ? 'لا نطلب رقم الهوية الوطنية عند التسجيل' : 'No national ID required at sign-up',
                locale === 'ar' ? 'يمكنك طلب حذف حسابك عبر قنوات الدعم' : 'You can request account deletion through support',
                locale === 'ar' ? 'يُنشأ حسابك من بيانات التسجيل التي تقدمها' : 'Your account uses the registration details you provide',
              ].map((item) => (
                <li key={item} className="flex items-start gap-1.5 text-[10px] text-slate-500"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" /> {item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div id="patient" className="scroll-mt-24 lg:pt-8">
          <PatientRegisterForm locale={locale} />
          <p className="mt-4 text-center text-[11px] text-slate-500">
            {locale === 'ar' ? 'لديك حساب بالفعل؟' : 'Already have an account?'}{' '}
            <Link href="/login" className="font-bold text-navy-900 hover:text-blue-600">{locale === 'ar' ? 'تسجيل الدخول' : 'Sign in'}</Link>
          </p>
        </div>
      </div>
      </div>
    </section>
  );
}
