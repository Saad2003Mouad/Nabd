import Link from 'next/link';
import { BadgeCheck, Building2, GraduationCap, Languages, Star, ShieldCheck, FileCheck2, ExternalLink, Clock4, CheckCircle2 } from 'lucide-react';
import { getLocale } from '@/lib/i18n';

export default async function DoctorProfilePage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الملف المهني' : 'Professional profile'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'ملف موحد يظهر في كل مؤسسة تعمل بها، مع التحكم في ما يظهر للعامة.' : 'One profile across every organization you work with, with control over what is public.'}</p>
        </div>
        <Link href="/doctors/doc_sara" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
          <ExternalLink className="h-4 w-4" /> {locale === 'ar' ? 'معاينة الملف العام' : 'Preview public profile'}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start gap-4">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-100 text-2xl font-extrabold text-navy-800">س</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-navy-900">د. سارة العبسي</h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100">
                    <BadgeCheck className="h-3 w-3" /> {locale === 'ar' ? 'معتمدة' : 'Verified'}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-blue-600">{locale === 'ar' ? 'استشارية طب الأسرة' : 'Family Medicine Consultant'}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
                  <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> 4.9 · 126 {locale === 'ar' ? 'تقييم' : 'reviews'}</span>
                  <span className="flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5" /> 12 {locale === 'ar' ? 'سنة خبرة' : 'years'}</span>
                  <span className="flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> العربية · English</span>
                </div>
              </div>
              <button type="button" className="rounded-xl border border-slate-200 px-3 py-2 text-[10px] font-bold text-navy-800 hover:bg-slate-50">{locale === 'ar' ? 'تعديل الملف' : 'Edit profile'}</button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold text-slate-500">{locale === 'ar' ? 'نبذة' : 'Bio'}</p>
                <p className="mt-1 rounded-xl bg-slate-50 p-3 text-[10px] leading-6 text-slate-600">
                  {locale === 'ar'
                    ? 'استشارية طب أسرة بخبرة 12 عامًا في الرعاية الوقائية وإدارة الأمراض المزمنة وصحة المرأة. مهتمة بالطب المبني على الأدلة والتواصل مع المريض.'
                    : 'Family medicine consultant with 12 years of experience in preventive care, chronic disease management, and women’s health. Focused on evidence-based care and patient communication.'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-500">{locale === 'ar' ? 'التخصصات' : 'Specialties'}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {['طب الأسرة', 'الأمراض المزمنة', 'صحة المرأة', 'الطب الوقائي'].map((item) => (
                    <span key={item} className="rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-semibold text-blue-700 ring-1 ring-blue-100">{item}</span>
                  ))}
                </div>
                <p className="mt-3 text-[10px] font-bold text-slate-500">{locale === 'ar' ? 'المؤهلات' : 'Qualifications'}</p>
                <div className="mt-1 grid gap-1">
                  {['بورد عربي في طب الأسرة', 'ماجستير الصحة العامة', 'دبلوم إدارة الأمراض المزمنة'].map((item) => (
                    <span key={item} className="flex items-center gap-1.5 text-[9px] text-slate-500"><CheckCircle2 className="h-3 w-3 text-emerald-500" /> {item}</span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Building2 className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'المؤسسات المرتبطة' : 'Organization affiliations'}</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {[
                { name: 'مركز نبض الطبي', role: 'استشارية طب الأسرة', since: 'يناير 2025', status: 'ACTIVE', primary: true },
                { name: 'مستشفى راحة', role: 'استشارية متعاونة', since: 'أغسطس 2025', status: 'ACTIVE', primary: false },
                { name: 'عيادة السلام التخصصية', role: 'استشارية سابقة', since: '2023 — 2024', status: 'ENDED', primary: false },
              ].map((org) => (
                <div key={org.name} className="flex items-center gap-3 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-50 text-slate-500"><Building2 className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] font-bold text-navy-900">{org.name}</p>
                      {org.primary && <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[7px] font-bold text-blue-700">{locale === 'ar' ? 'رئيسي' : 'Primary'}</span>}
                    </div>
                    <p className="text-[9px] text-slate-400">{org.role} · {org.since}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${org.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                    {org.status === 'ACTIVE' ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'منتهي' : 'Ended')}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[9px] text-slate-400">{locale === 'ar' ? 'الانضمام لمؤسسة جديدة يتم بدعوة منها أو بطلب منك مع موافقتها.' : 'Joining a new organization requires its invitation or approval of your request.'}</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><FileCheck2 className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'المستندات والاعتماد' : 'Documents & verification'}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { name: locale === 'ar' ? 'ترخيص مزاولة المهنة' : 'Practice license', status: 'VERIFIED', expiry: '2027-04-30' },
                { name: locale === 'ar' ? 'شهادة البورد' : 'Board certificate', status: 'VERIFIED', expiry: '—' },
                { name: locale === 'ar' ? 'الهوية الرسمية' : 'Government ID', status: 'VERIFIED', expiry: '—' },
                { name: locale === 'ar' ? 'شهادة حسن السيرة' : 'Good standing', status: 'PENDING', expiry: '—' },
              ].map((doc) => (
                <div key={doc.name} className="flex items-center gap-2.5 rounded-xl border border-slate-100 p-3">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${doc.status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                    {doc.status === 'VERIFIED' ? <ShieldCheck className="h-4 w-4" /> : <Clock4 className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold text-navy-900">{doc.name}</p>
                    <p className="text-[8px] text-slate-400">{doc.status === 'VERIFIED' ? (locale === 'ar' ? `موثّق · ينتهي ${doc.expiry}` : `Verified · expires ${doc.expiry}`) : (locale === 'ar' ? 'قيد المراجعة' : 'Under review')}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'ظهور الملف' : 'Profile visibility'}</h2>
            <div className="mt-2.5 grid gap-2">
              {[
                { label: locale === 'ar' ? 'الملف العام' : 'Public profile', desc: locale === 'ar' ? 'يظهر في دليل الأطباء' : 'Listed in doctor directory', on: true },
                { label: locale === 'ar' ? 'الحجز المباشر' : 'Direct booking', desc: locale === 'ar' ? 'استقبال حجوزات جديدة' : 'Accept new bookings', on: true },
                { label: locale === 'ar' ? 'الرسائل' : 'Messages', desc: locale === 'ar' ? 'من المرضى الحاليين' : 'From existing patients', on: true },
              ].map((item) => (
                <label key={item.label} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  <div>
                    <p className="text-[10px] font-bold text-navy-900">{item.label}</p>
                    <p className="text-[8px] text-slate-400">{item.desc}</p>
                  </div>
                  <input type="checkbox" defaultChecked={item.on} className="peer sr-only" />
                  <span className="relative h-4.5 w-8 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-navy-800 after:absolute after:start-0.5 after:top-0.5 after:h-3.5 after:w-3.5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-3.5 rtl:peer-checked:after:-translate-x-3.5" />
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'التقييمات' : 'Ratings'}</h2>
            <div className="mt-3 flex items-center gap-3">
              <p className="text-3xl font-extrabold text-navy-900">4.9</p>
              <div>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => <Star key={star} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />)}
                </div>
                <p className="mt-0.5 text-[9px] text-slate-400">126 {locale === 'ar' ? 'تقييمًا موثقًا' : 'verified reviews'}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1.5">
              {[{ stars: 5, pct: 88 }, { stars: 4, pct: 9 }, { stars: 3, pct: 2 }, { stars: 2, pct: 1 }, { stars: 1, pct: 0 }].map((row) => (
                <div key={row.stars} className="flex items-center gap-2 text-[8px] text-slate-400">
                  <span className="w-2">{row.stars}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${row.pct}%` }} /></div>
                  <span className="w-6 text-end">{row.pct}%</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[8px] leading-4 text-slate-400">{locale === 'ar' ? 'التقييمات من مرضى لديهم زيارة مكتملة فقط.' : 'Reviews come only from patients with a completed visit.'}</p>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="text-[9px] leading-4 text-emerald-800">{locale === 'ar' ? 'الملف المهني يخضع لمراجعة دورية. أي تغيير في الترخيص يجب الإبلاغ عنه خلال 7 أيام.' : 'The professional profile is periodically reviewed. License changes must be reported within 7 days.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
