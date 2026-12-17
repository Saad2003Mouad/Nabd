import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, HeartPulse, LockKeyhole, ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { JoinPaths } from '@/components/auth/join-paths';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'إنشاء حساب في نبض' : 'Create a NABD account',
    description: locale === 'ar'
      ? 'اختر حساب المريض أو الطبيب أو المؤسسة الصحية، وأكمل النموذج المناسب مباشرة.'
      : 'Choose a patient, clinician, or healthcare organization account and complete the matching form.',
    path: '/join',
  });
}

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const params = await searchParams;
  const initial = params.path === 'doctor' || params.path === 'organization' || params.path === 'patient'
    ? params.path
    : 'patient';

  return (
    <main className="relative isolate min-h-[75vh] overflow-hidden bg-[#f4f3ef] text-navy-950">
      <div className="pointer-events-none absolute -start-40 -top-44 h-[32rem] w-[32rem] rounded-full bg-[#ffd9dd]/60 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -end-48 top-40 h-[36rem] w-[36rem] rounded-full bg-sky-100/80 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute inset-0 opacity-[.22] [background-image:radial-gradient(#9caebb_0.7px,transparent_0.7px)] [background-size:22px_22px]" aria-hidden />

      <div className="relative mx-auto max-w-[1180px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white bg-white/80 px-3.5 py-1.5 text-[10px] font-extrabold text-[#bd1a32] shadow-sm">
            <HeartPulse className="h-3.5 w-3.5" />
            {ar ? 'ابدأ رحلتك مع نبض' : 'START YOUR JOURNEY WITH NABD'}
          </span>
          <h1 className="mt-5 text-[clamp(2rem,5vw,3.55rem)] font-extrabold leading-[1.18] tracking-tight text-[#102d45]">
            {ar ? <>حساب واحد،<span className="text-[#d51d38]"> ومساحة تناسب دورك.</span></> : <>One account,<span className="text-[#d51d38]"> built around your role.</span></>}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[13px] leading-7 text-slate-600 sm:text-[14px]">
            {ar
              ? 'اختر نوع الحساب لتظهر لك البيانات والنموذج المناسبان مباشرة. تسجيل المريض فوري، أما حساب الطبيب والمؤسسة فيبدأ بطلب توثيق ومراجعة.'
              : 'Choose an account type to see the right fields immediately. Patient registration is instant; clinician and organization accounts begin with a verification request.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[10px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />{ar ? 'نموذج مخصص لكل دور' : 'A form for each role'}</span>
            <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-3.5 w-3.5 text-blue-700" />{ar ? 'صلاحيات وبيانات منفصلة' : 'Role-scoped access and data'}</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />{ar ? 'توثيق قبل تفعيل الحساب المهني' : 'Professional verification before activation'}</span>
          </div>
        </div>

        <section className="mx-auto mt-9 max-w-[980px] overflow-hidden rounded-[28px] border border-white bg-white/95 shadow-[0_35px_100px_-48px_rgba(13,43,65,.42)] ring-1 ring-navy-950/5 backdrop-blur sm:mt-11 sm:rounded-[34px]">
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-[linear-gradient(110deg,#fbfcfb_0%,#fff6f6_100%)] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6">
            <div>
              <p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-[#d51d38]">{ar ? 'إنشاء حساب جديد' : 'NEW ACCOUNT'}</p>
              <h2 className="mt-1 text-[17px] font-extrabold text-navy-950 sm:text-[19px]">{ar ? 'من يستخدم نبض؟' : 'Who is joining NABD?'}</h2>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50/80 px-3 py-1.5 text-[9px] font-bold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              {ar ? 'بياناتك محمية حسب الدور' : 'Your information is protected by role'}
            </span>
          </div>
          <div className="p-4 sm:p-7 lg:p-8">
            <JoinPaths locale={locale} initial={initial} />
            <p className="mt-6 border-t border-slate-100 pt-5 text-center text-[11px] text-slate-500">
              {ar ? 'لديك حساب بالفعل؟' : 'Already have an account?'}{' '}
              <Link href="/login" className="inline-flex items-center gap-1 font-extrabold text-[#bd1a32] transition hover:text-navy-950">
                {ar ? 'تسجيل الدخول' : 'Sign in'}
                <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              </Link>
            </p>
          </div>
        </section>

        <p className="mx-auto mt-5 max-w-xl text-center text-[9px] leading-5 text-slate-400">
          {ar
            ? 'لا تدخل بيانات طبية حساسة في نموذج إنشاء الحساب. أضف التفاصيل الصحية داخل بوابة المريض بعد تسجيل الدخول.'
            : 'Do not add sensitive medical details to account registration. Add health information inside the patient portal after signing in.'}
        </p>
      </div>
    </main>
  );
}
