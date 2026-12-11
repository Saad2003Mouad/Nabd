import type { Metadata } from 'next';
import Link from 'next/link';
import { Stethoscope, CalendarDays, Users, ShieldCheck, ArrowLeft, ArrowRight, CheckCircle2, Sparkles, Clock, FileHeart } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { DoctorApplyForm } from '@/components/forms/doctor-apply-form';

export const metadata: Metadata = { title: 'للأطباء' };

export default async function ForDoctorsPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
              <Stethoscope className="h-3.5 w-3.5" /> {locale === 'ar' ? 'نبض للأطباء' : 'NABD for doctors'}
            </span>
            <h1 className="mt-5 text-balance text-3xl font-extrabold leading-tight text-navy-900 sm:text-4xl">
              {locale === 'ar' ? 'ملفك المهني… معك في كل مؤسسة.' : 'Your professional profile, across every organization.'}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-8 text-slate-500">
              {locale === 'ar'
                ? 'ابنِ ملفًا موحدًا يوثق ترخيصك وخبرتك وتخصصاتك، واعمل مع عدة مؤسسات دون تكرار بياناتك. جدول واحد، طابور أذكى، وتجربة تحترم وقتك.'
                : 'Build one verified profile for your license, experience, and specialties, and work with multiple organizations without re-entering data. One schedule, a smarter queue, and a workflow that respects your time.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              <Link href="#apply" className="inline-flex h-11 items-center gap-2 rounded-xl bg-navy-800 px-5 text-sm font-bold text-white transition hover:bg-navy-900">
                {locale === 'ar' ? 'قدّم كطبيب' : 'Apply as a doctor'} <Arrow className="h-4 w-4" />
              </Link>
              <Link href="/login?role=doctor" className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-navy-800 transition hover:bg-slate-50">
                {locale === 'ar' ? 'دخول الأطباء' : 'Doctor sign in'}
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-blue-50 to-white p-6">
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-xl font-extrabold text-navy-800">س</div>
                <div>
                  <p className="text-sm font-bold text-navy-900">د. سارة العبسي</p>
                  <p className="text-[11px] text-blue-600">{locale === 'ar' ? 'استشارية طب الأسرة' : 'Family Medicine Consultant'}</p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-2.5 w-2.5" /> {locale === 'ar' ? 'موثّق' : 'Verified'}
                  </span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { icon: CalendarDays, label: locale === 'ar' ? 'الجدول العالمي' : 'Global schedule', value: locale === 'ar' ? '3 مؤسسات' : '3 organizations' },
                  { icon: Clock, label: locale === 'ar' ? 'متوسط الزيارة' : 'Avg. visit', value: '18 min' },
                  { icon: Users, label: locale === 'ar' ? 'مرضى هذا الأسبوع' : 'Patients this week', value: '62' },
                  { icon: FileHeart, label: locale === 'ar' ? 'ملاحظات معلقة' : 'Draft notes', value: '3' },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-slate-50 p-3">
                    <item.icon className="h-3.5 w-3.5 text-blue-500" />
                    <p className="mt-1.5 text-[9px] text-slate-400">{item.label}</p>
                    <p className="text-xs font-bold text-navy-900">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl bg-navy-800 p-3 text-white">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold text-blue-200">{locale === 'ar' ? 'الموعد الحالي' : 'Current visit'}</p>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[8px] font-bold">10:00</span>
                </div>
                <p className="mt-1 text-xs font-bold">هدى العزي · NBD-10502</p>
                <p className="text-[9px] text-blue-200">{locale === 'ar' ? 'صداع متكرر — زيارة أولى' : 'Recurrent headache — first visit'}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: CalendarDays, title: locale === 'ar' ? 'جدول عالمي واحد' : 'One global schedule', body: locale === 'ar' ? 'أوقات عملك عبر كل المؤسسات في تقويم واحد، بدون تعارض.' : 'Your availability across every organization in one conflict-free calendar.' },
            { icon: Sparkles, title: locale === 'ar' ? 'ملف موحد' : 'Unified profile', body: locale === 'ar' ? 'تخصصاتك وخبرتك وترخيصك مرة واحدة، وتظهر في كل مؤسسة.' : 'Specialties, experience, and license entered once, shown everywhere.' },
            { icon: Users, title: locale === 'ar' ? 'طابور ذكي' : 'Smart queue', body: locale === 'ar' ? 'ترتيب المرضى، حالة الزيارة، ووقت الانتظار المتوقع.' : 'Patient order, visit status, and expected wait time.' },
            { icon: ShieldCheck, title: locale === 'ar' ? 'خصوصية تامة' : 'Privacy by default', body: locale === 'ar' ? 'ترى فقط مرضى المؤسسة التي تعمل بها، بموجب صلاحية نشطة.' : 'You only see patients of the organization you are active in.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><item.icon className="h-5 w-5" /></span>
              <h3 className="mt-3 text-sm font-bold text-navy-900">{item.title}</h3>
              <p className="mt-1.5 text-[11px] leading-6 text-slate-500">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="apply" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'طلب اعتماد طبيب' : 'Doctor verification'}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-500">
              {locale === 'ar'
                ? 'نراجع الترخيص والهوية قبل ظهور ملفك للعامة. يمكنك الانضمام لمؤسسة بعد الاعتماد أو دعوتك من مؤسسة.'
                : 'We verify your license and identity before your profile appears publicly. You can join an organization after approval or by invitation.'}
            </p>
            <ul className="mt-5 grid gap-2.5">
              {[
                locale === 'ar' ? 'ترخيص مزاولة مهنة ساري' : 'Active practice license',
                locale === 'ar' ? 'هوية رسمية' : 'Government ID',
                locale === 'ar' ? 'شهادات التخصص' : 'Specialty certificates',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-6 text-amber-900">
              {locale === 'ar' ? 'نسخة تجريبية: يتم حفظ الطلب محليًا ولا يُرسل خارجيًا.' : 'Demo build: the application is stored locally and not sent externally.'}
            </div>
          </div>
          <DoctorApplyForm locale={locale} />
        </div>
      </section>
    </>
  );
}
