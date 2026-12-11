import {
  Settings, Building2, MapPin, Phone, Mail, Globe, Clock, ShieldCheck, Bell, KeyRound,
  PlugZap, AlertTriangle, Save, CheckCircle2, Lock, Sparkles, Database,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';

export default async function OrgSettingsPage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'إعدادات المؤسسة' : 'Organization settings'}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'الملف العام، التواصل، قواعد الحجز، والتكاملات.' : 'Public profile, contact, booking rules, and integrations.'}
          </p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white hover:bg-navy-900">
          <Save className="h-4 w-4" /> {locale === 'ar' ? 'حفظ التغييرات' : 'Save changes'}
        </button>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 no-scrollbar">
        {[
          { ar: 'الملف العام', en: 'Public profile', active: true },
          { ar: 'التواصل', en: 'Contact' },
          { ar: 'ساعات العمل', en: 'Hours' },
          { ar: 'الحجز', en: 'Booking' },
          { ar: 'التكاملات', en: 'Integrations' },
          { ar: 'الأمان', en: 'Security' },
        ].map((tab) => (
          <span key={tab.en} className={cn('shrink-0 rounded-xl px-4 py-2 text-[10px] font-bold', tab.active ? 'bg-navy-800 text-white' : 'text-slate-500')}>
            {locale === 'ar' ? tab.ar : tab.en}
          </span>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Building2 className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الملف العام' : 'Public profile'}</h2>
            <p className="mt-0.5 text-[9px] text-slate-400">{locale === 'ar' ? 'يظهر هذا المحتوى في دليل المؤسسات.' : 'This content appears in the organization directory.'}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={locale === 'ar' ? 'الاسم بالعربية' : 'Arabic name'} value="مركز نبض الطبي" />
              <Field label={locale === 'ar' ? 'الاسم بالإنجليزية' : 'English name'} value="NABD Medical Center" dir="ltr" />
              <label className="grid gap-1.5 text-[10px] font-semibold text-slate-600 sm:col-span-2">
                {locale === 'ar' ? 'نبذة' : 'Description'}
                <textarea rows={3} defaultValue="رعاية متكاملة تجمع الطب العام والأسرة والقلب والأطفال في بيئة رقمية واحدة." className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal outline-none focus:border-blue-400" />
              </label>
              <label className="grid gap-1.5 text-[10px] font-semibold text-slate-600">
                {locale === 'ar' ? 'نوع المؤسسة' : 'Organization type'}
                <select defaultValue="MEDICAL_CENTER" className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-normal">
                  <option value="MEDICAL_CENTER">{locale === 'ar' ? 'مركز طبي' : 'Medical center'}</option>
                  <option value="CLINIC">{locale === 'ar' ? 'عيادة' : 'Clinic'}</option>
                  <option value="HOSPITAL">{locale === 'ar' ? 'مستشفى' : 'Hospital'}</option>
                  <option value="LABORATORY">{locale === 'ar' ? 'مختبر' : 'Laboratory'}</option>
                </select>
              </label>
              <Field label={locale === 'ar' ? 'الموقع الإلكتروني' : 'Website'} value="nabd.demo" dir="ltr" icon={Globe} />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><MapPin className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'التواصل والموقع' : 'Contact & location'}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={locale === 'ar' ? 'هاتف الاستقبال' : 'Reception phone'} value="+967 1 234 567" dir="ltr" icon={Phone} />
              <Field label={locale === 'ar' ? 'البريد الرسمي' : 'Official email'} value="owner@nabd.demo" dir="ltr" icon={Mail} />
              <Field label={locale === 'ar' ? 'المدينة' : 'City'} value="صنعاء" />
              <Field label={locale === 'ar' ? 'الحي' : 'District'} value="حدة" />
              <Field label={locale === 'ar' ? 'العنوان التفصيلي' : 'Street address'} value="شارع حدة، أمام مستشفى النور" />
              <Field label={locale === 'ar' ? 'المنطقة الزمنية' : 'Timezone'} value="Asia/Aden" dir="ltr" />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Clock className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'ساعات العمل' : 'Opening hours'}</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {[
                { day: locale === 'ar' ? 'السبت — الخميس' : 'Saturday — Thursday', open: '08:00', close: '21:00', active: true },
                { day: locale === 'ar' ? 'الجمعة' : 'Friday', open: '14:00', close: '20:00', active: true },
                { day: locale === 'ar' ? 'الطوارئ' : 'Emergency', open: '00:00', close: '23:59', active: true },
              ].map((row) => (
                <div key={row.day} className="flex flex-wrap items-center gap-2 py-2.5">
                  <span className="w-36 text-[10px] font-semibold text-navy-900">{row.day}</span>
                  <input type="time" defaultValue={row.open} className="h-8 rounded-lg border border-slate-200 px-2 text-[10px]" />
                  <span className="text-[9px] text-slate-400">—</span>
                  <input type="time" defaultValue={row.close} className="h-8 rounded-lg border border-slate-200 px-2 text-[10px]" />
                  <label className="ms-auto flex items-center gap-1.5 text-[8px] text-slate-400">
                    <input type="checkbox" defaultChecked={row.active} className="h-3 w-3 rounded" /> {locale === 'ar' ? 'مفتوح' : 'Open'}
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Bell className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الإشعارات' : 'Notifications'}</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {[
                { title: locale === 'ar' ? 'موعد جديد' : 'New appointment', body: locale === 'ar' ? 'إشعار فوري لفريق الاستقبال.' : 'Instant alert to reception.', on: true },
                { title: locale === 'ar' ? 'إلغاء موعد' : 'Cancellation', body: locale === 'ar' ? 'إشعار للمدير والطبيب.' : 'Notify manager and doctor.', on: true },
                { title: locale === 'ar' ? 'فاتورة متأخرة' : 'Overdue invoice', body: locale === 'ar' ? 'تذكير أسبوعي للمحاسب.' : 'Weekly reminder to accounting.', on: true },
                { title: locale === 'ar' ? 'ملخص يومي' : 'Daily digest', body: locale === 'ar' ? 'ملخص الأداء كل مساء.' : 'Performance summary each evening.', on: false },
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

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><PlugZap className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'التكاملات' : 'Integrations'}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { name: 'WhatsApp Business', desc: locale === 'ar' ? 'تذكيرات المواعيد' : 'Appointment reminders', state: locale === 'ar' ? 'غير متصل' : 'Not connected' },
                { name: 'بوابة الدفع', desc: locale === 'ar' ? 'مدى/فيزا — قيد الإعداد' : 'Cards/wallets — setup pending', state: locale === 'ar' ? 'معطّل' : 'Disabled' },
                { name: 'التأمين الصحي', desc: locale === 'ar' ? 'التحقق من التغطية' : 'Coverage verification', state: locale === 'ar' ? 'غير متصل' : 'Not connected' },
                { name: 'الرسائل النصية', desc: locale === 'ar' ? 'SMS محلي' : 'Local SMS', state: locale === 'ar' ? 'غير متصل' : 'Not connected' },
              ].map((integration) => (
                <div key={integration.name} className="flex items-center gap-2.5 rounded-xl border border-slate-100 p-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-400"><PlugZap className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold text-navy-900">{integration.name}</p>
                    <p className="text-[8px] text-slate-400">{integration.desc}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[7px] font-bold text-slate-500">{integration.state}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[8px] leading-4 text-slate-400">
              {locale === 'ar' ? 'لا يتم تفعيل أي تكامل قبل توفير بيانات الاعتماد الرسمية واختباره في بيئة آمنة.' : 'No integration is enabled before official credentials are provided and tested in a secure environment.'}
            </p>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-xl font-extrabold text-navy-800">نب</span>
            <p className="mt-2 text-xs font-bold text-navy-900">{locale === 'ar' ? 'مركز نبض الطبي' : 'NABD Medical Center'}</p>
            <p className="text-[9px] text-slate-400">NBD-ORG-0042</p>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[8px] font-bold text-emerald-700">
              <ShieldCheck className="h-3 w-3" /> {locale === 'ar' ? 'موثّق' : 'Verified'}
            </span>
            <button type="button" className="mt-3 w-full rounded-xl border border-slate-200 py-2 text-[9px] font-bold text-navy-800 hover:bg-slate-50">{locale === 'ar' ? 'تغيير الشعار' : 'Change logo'}</button>
            <p className="mt-1 text-[8px] text-slate-400">PNG / JPG · 512×512</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-2 text-xs font-bold text-navy-900"><Lock className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الأمان' : 'Security'}</h2>
            <div className="mt-2 grid gap-1.5">
              {[
                { label: locale === 'ar' ? 'التحقق بخطوتين' : 'Two-factor auth', value: locale === 'ar' ? 'مفعّل للمالك' : 'Owner enabled', tone: 'text-emerald-600' },
                { label: locale === 'ar' ? 'الجلسات النشطة' : 'Active sessions', value: '4', tone: 'text-navy-900' },
                { label: locale === 'ar' ? 'آخر تدقيق أمني' : 'Last security review', value: '2026-11-20', tone: 'text-slate-500' },
              ].map((row) => (
                <div key={row.label} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-2 text-[9px]">
                  <span className="text-slate-400">{row.label}</span><span className={cn('font-bold', row.tone)}>{row.value}</span>
                </div>
              ))}
            </div>
            <button type="button" className="mt-2 w-full rounded-lg border border-slate-200 py-1.5 text-[9px] font-bold text-navy-800">{locale === 'ar' ? 'إدارة الجلسات' : 'Manage sessions'}</button>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-amber-900"><Sparkles className="h-4 w-4" /> {locale === 'ar' ? 'ميزات قادمة' : 'Coming soon'}</h2>
            <div className="mt-2 grid gap-1.5 text-[9px] text-amber-900">
              <p className="flex items-center gap-1.5"><Database className="h-3 w-3" /> {locale === 'ar' ? 'تخزين مستندات مشفر' : 'Encrypted document storage'}</p>
              <p className="flex items-center gap-1.5"><Sparkles className="h-3 w-3" /> {locale === 'ar' ? 'مساعد توثيق سريري (اختياري)' : 'Clinical scribe (optional)'}</p>
            </div>
            <p className="mt-2 text-[8px] leading-4 text-amber-800/80">{locale === 'ar' ? 'تُفعّل فقط بعد ضبط مفاتيح الخدمة وسياسة استخدام بيانات المرضى.' : 'Enabled only after service keys and a patient-data policy are configured.'}</p>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-red-700"><AlertTriangle className="h-4 w-4" /> {locale === 'ar' ? 'منطقة الخطر' : 'Danger zone'}</h2>
            <p className="mt-1 text-[9px] leading-4 text-red-700/80">{locale === 'ar' ? 'تعطيل المؤسسة يخفيها فورًا ويوقف الحجوزات. البيانات تبقى وفق مدة الاحتفاظ القانونية.' : 'Deactivating hides the organization immediately and stops bookings. Data is retained per legal retention.'}</p>
            <button type="button" className="mt-2 w-full rounded-lg border border-red-200 bg-white py-1.5 text-[9px] font-bold text-red-600 hover:bg-red-50">{locale === 'ar' ? 'طلب تعطيل المؤسسة' : 'Request deactivation'}</button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[8px] text-slate-400">
            <CheckCircle2 className="h-3 w-3 text-emerald-500" /> {locale === 'ar' ? 'التغييرات تُسجَّل في سجل التدقيق' : 'Changes are written to the audit log'}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value, dir, icon: Icon }: { label: string; value: string; dir?: 'ltr' | 'rtl'; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <label className="grid gap-1.5 text-[10px] font-semibold text-slate-600">
      {label}
      <span className="relative">
        {Icon && <Icon className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />}
        <input defaultValue={value} dir={dir} className={cn('h-10 w-full rounded-xl border border-slate-200 text-xs font-normal outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10', Icon ? 'ps-9 pe-3' : 'px-3')} />
      </span>
    </label>
  );
}
