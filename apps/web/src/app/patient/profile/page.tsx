import { UserRound, Mail, Phone, MapPin, ShieldCheck, Bell, Globe, Lock, Smartphone, Trash2, CheckCircle2 } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { patientProfile } from '@/lib/demo-data';

export default async function PatientProfilePage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الملف الشخصي' : 'Profile'}</h1>
        <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'بياناتك، تفضيلاتك، وأمان حسابك.' : 'Your details, preferences, and account security.'}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><UserRound className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'البيانات الشخصية' : 'Personal information'}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={locale === 'ar' ? 'الاسم الأول' : 'First name'} defaultValue={locale === 'ar' ? 'أمل' : 'Amal'} />
              <Field label={locale === 'ar' ? 'اسم العائلة' : 'Last name'} defaultValue={locale === 'ar' ? 'محمد الحميري' : 'Mohammed Alhimiari'} />
              <Field label={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'} defaultValue={patientProfile.email} dir="ltr" icon={Mail} />
              <Field label={locale === 'ar' ? 'رقم الهاتف' : 'Phone'} defaultValue={patientProfile.phone} dir="ltr" icon={Phone} />
              <Field label={locale === 'ar' ? 'تاريخ الميلاد' : 'Date of birth'} defaultValue="1994-03-12" />
              <Field label={locale === 'ar' ? 'المدينة' : 'City'} defaultValue={locale === 'ar' ? 'صنعاء' : "Sana'a"} icon={MapPin} />
            </div>
            <button type="button" className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900">
              <CheckCircle2 className="h-4 w-4" /> {locale === 'ar' ? 'حفظ التغييرات' : 'Save changes'}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Globe className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'التفضيلات' : 'Preferences'}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
                {locale === 'ar' ? 'اللغة' : 'Language'}
                <select defaultValue={locale} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-navy-800">
                  <option value="ar">العربية</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
                {locale === 'ar' ? 'المنطقة الزمنية' : 'Timezone'}
                <select defaultValue="Asia/Aden" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-navy-800">
                  <option value="Asia/Aden">Asia/Aden</option>
                  <option value="Asia/Riyadh">Asia/Riyadh</option>
                  <option value="UTC">UTC</option>
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Bell className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الإشعارات' : 'Notifications'}</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {[
                { title: locale === 'ar' ? 'تذكير المواعيد' : 'Appointment reminders', body: locale === 'ar' ? 'قبل 24 ساعة وقبل ساعة من الموعد.' : '24 hours and 1 hour before visits.', on: true },
                { title: locale === 'ar' ? 'نتائج التحاليل' : 'Lab results', body: locale === 'ar' ? 'عند جاهزية أي نتيجة جديدة.' : 'When new results are ready.', on: true },
                { title: locale === 'ar' ? 'الرسائل' : 'Messages', body: locale === 'ar' ? 'عند رد الطبيب أو المؤسسة.' : 'When a doctor or organization replies.', on: true },
                { title: locale === 'ar' ? 'عروض ونصائح' : 'Offers & tips', body: locale === 'ar' ? 'محتوى صحي وأخبار المنصة.' : 'Health content and platform news.', on: false },
              ].map((item) => (
                <label key={item.title} className="flex cursor-pointer items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[11px] font-bold text-navy-900">{item.title}</p>
                    <p className="text-[9px] text-slate-400">{item.body}</p>
                  </div>
                  <input type="checkbox" defaultChecked={item.on} className="peer sr-only" />
                  <span className="relative h-5 w-9 shrink-0 rounded-full bg-slate-200 transition peer-checked:bg-navy-800 after:absolute after:start-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4" />
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-blue-100 text-2xl font-extrabold text-navy-800">{locale === 'ar' ? 'أم' : 'AM'}</span>
            <h2 className="mt-3 text-sm font-bold text-navy-900">{locale === 'ar' ? patientProfile.name : patientProfile.nameEn}</h2>
            <p className="text-[10px] text-slate-400">{patientProfile.fileNumber}</p>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700">
              <ShieldCheck className="h-3 w-3" /> {locale === 'ar' ? 'حساب موثّق' : 'Verified account'}
            </span>
            <button type="button" className="mt-3 w-full rounded-xl border border-slate-200 py-2 text-[10px] font-bold text-navy-800 hover:bg-slate-50">{locale === 'ar' ? 'تغيير الصورة' : 'Change photo'}</button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-xs font-bold text-navy-900"><Lock className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الأمان' : 'Security'}</h2>
            <div className="mt-3 grid gap-2">
              <button type="button" className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[10px] font-semibold text-navy-800 hover:bg-slate-100">
                {locale === 'ar' ? 'تغيير كلمة المرور' : 'Change password'} <Lock className="h-3.5 w-3.5 text-slate-400" />
              </button>
              <button type="button" className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-[10px] font-semibold text-navy-800 hover:bg-slate-100">
                {locale === 'ar' ? 'التحقق بخطوتين' : 'Two-factor auth'}
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">{locale === 'ar' ? 'غير مفعّل' : 'Off'}</span>
              </button>
            </div>
            <div className="mt-4">
              <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">{locale === 'ar' ? 'الجلسات النشطة' : 'Active sessions'}</p>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-100 p-2.5">
                <Smartphone className="h-4 w-4 text-slate-400" />
                <div className="flex-1">
                  <p className="text-[10px] font-semibold text-navy-900">{locale === 'ar' ? 'هذا المتصفح' : 'This browser'}</p>
                  <p className="text-[8px] text-slate-400">Windows · Sana’a</p>
                </div>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50/50 p-5">
            <h2 className="flex items-center gap-2 text-xs font-bold text-red-700"><Trash2 className="h-4 w-4" /> {locale === 'ar' ? 'حذف الحساب' : 'Delete account'}</h2>
            <p className="mt-1.5 text-[9px] leading-4 text-red-700/80">{locale === 'ar' ? 'يحذف حسابك وبياناتك الشخصية نهائيًا. لا يمكن التراجع.' : 'Permanently deletes your account and personal data. Irreversible.'}</p>
            <button type="button" className="mt-2.5 w-full rounded-xl border border-red-200 bg-white py-2 text-[10px] font-bold text-red-600 hover:bg-red-50">{locale === 'ar' ? 'طلب الحذف' : 'Request deletion'}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, defaultValue, dir, icon: Icon }: { label: string; defaultValue: string; dir?: 'ltr' | 'rtl'; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
      {label}
      <span className="relative">
        {Icon && <Icon className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />}
        <input defaultValue={defaultValue} dir={dir} className={`h-10 w-full rounded-xl border border-slate-200 text-xs font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 ${Icon ? 'ps-9 pe-3' : 'px-3'}`} />
      </span>
    </label>
  );
}
