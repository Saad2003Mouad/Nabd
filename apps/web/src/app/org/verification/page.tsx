import {
  BadgeCheck, ShieldCheck, FileCheck2, Clock4, AlertTriangle, Building2, FileText, CheckCircle2,
  CalendarDays, Upload, ArrowLeft, ArrowRight, Landmark, Stethoscope,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';

const documents = [
  { id: 'd1', name: 'السجل التجاري', nameEn: 'Commercial registration', status: 'VERIFIED', number: 'CR-44120', expires: '2027-06-30', updated: 'قبل 3 أشهر' },
  { id: 'd2', name: 'ترخيص وزارة الصحة', nameEn: 'Ministry of Health license', status: 'VERIFIED', number: 'MOH-9938', expires: '2027-04-30', updated: 'قبل 3 أشهر' },
  { id: 'd3', name: 'شهادة التأمين المهني', nameEn: 'Professional liability insurance', status: 'VERIFIED', number: 'INS-77120', expires: '2026-12-31', updated: 'قبل شهر' },
  { id: 'd4', name: 'عقد إيجار الفرع الرئيسي', nameEn: 'Main branch lease', status: 'VERIFIED', number: 'LEASE-2025', expires: '2027-01-01', updated: 'قبل 5 أشهر' },
  { id: 'd5', name: 'قائمة الأطباء المرخصين', nameEn: 'Licensed doctors roster', status: 'PENDING', number: '—', expires: '—', updated: 'قبل يومين' },
];

const timeline = [
  { id: 't1', title: 'تم اعتماد المؤسسة', titleEn: 'Organization approved', date: '2026-08-14', actor: 'فريق الامتثال — نبض', tone: 'emerald' },
  { id: 't2', title: 'تم التحقق من السجل التجاري', titleEn: 'Commercial registration verified', date: '2026-08-12', actor: 'مريم المشرفة', tone: 'blue' },
  { id: 't3', title: 'تم استلام المستندات', titleEn: 'Documents received', date: '2026-08-10', actor: 'النظام', tone: 'slate' },
  { id: 't4', title: 'إرسال طلب الاعتماد', titleEn: 'Application submitted', date: '2026-08-09', actor: 'د. سارة العبسي', tone: 'slate' },
];

const checklist = [
  { label: 'السجل التجاري ساري', labelEn: 'Valid commercial registration', done: true },
  { label: 'ترخيص وزارة الصحة مرفق', labelEn: 'Ministry license attached', done: true },
  { label: 'تأمين المسؤولية المهنية', labelEn: 'Professional liability insurance', done: true },
  { label: 'بيانات المالك موثقة', labelEn: 'Owner identity verified', done: true },
  { label: 'قائمة الأطباء محدثة', labelEn: 'Doctor roster up to date', done: false },
  { label: 'سياسة الخصوصية موقعة', labelEn: 'Privacy policy signed', done: true },
];

export default async function OrgVerificationPage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الاعتماد والامتثال' : 'Verification & compliance'}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {locale === 'ar' ? 'حالة اعتماد المؤسسة ومستنداتها — كل مستند يُراجع دوريًا قبل انتهائه.' : 'Your organization’s verification status and documents — reviewed periodically before expiry.'}
        </p>
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 ring-4 ring-emerald-50">
            <BadgeCheck className="h-8 w-8" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-navy-900">{locale === 'ar' ? 'مؤسسة موثّقة' : 'Verified organization'}</h2>
              <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[8px] font-bold text-white">NABD VERIFIED</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {locale === 'ar' ? 'مركز نبض الطبي · صنعاء · مركز طبي · تاريخ الاعتماد 14 أغسطس 2026' : 'NABD Medical Center · Sana’a · Medical center · Verified 14 August 2026'}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[9px] text-slate-500">
              <span className="flex items-center gap-1"><FileCheck2 className="h-3 w-3 text-emerald-500" /> {locale === 'ar' ? 'مستندات مكتملة 4/5' : 'Documents 4/5 complete'}</span>
              <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3 text-emerald-500" /> {locale === 'ar' ? 'المراجعة القادمة: فبراير 2027' : 'Next review: February 2027'}</span>
              <span className="flex items-center gap-1"><Landmark className="h-3 w-3 text-emerald-500" /> {locale === 'ar' ? 'السجل التجاري CR-44120' : 'CR-44120'}</span>
            </div>
          </div>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50">
            <Upload className="h-4 w-4" /> {locale === 'ar' ? 'رفع مستند' : 'Upload document'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'الاعتماد' : 'Verification', value: locale === 'ar' ? 'نشط' : 'Active', icon: ShieldCheck, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'مستندات موثقة' : 'Verified docs', value: '4 / 5', icon: FileCheck2, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'قيد المراجعة' : 'In review', value: '1', icon: Clock4, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'ينتهي قريبًا' : 'Expiring soon', value: '1', icon: AlertTriangle, tone: 'bg-red-50 text-red-500' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><FileText className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'المستندات' : 'Documents'}</h2>
              <span className="text-[9px] text-slate-400">{locale === 'ar' ? 'آخر تحديث: اليوم' : 'Updated today'}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {documents.map((document) => (
                <div key={document.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', document.status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600')}>
                    {document.status === 'VERIFIED' ? <FileCheck2 className="h-4 w-4" /> : <Clock4 className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-navy-900">{locale === 'ar' ? document.name : document.nameEn}</p>
                    <p className="text-[8px] text-slate-400">
                      {document.number !== '—' ? `${document.number} · ` : ''}
                      {document.status === 'VERIFIED' ? (locale === 'ar' ? `ينتهي ${document.expires}` : `Expires ${document.expires}`) : (locale === 'ar' ? 'قيد المراجعة' : 'Under review')}
                    </p>
                  </div>
                  <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', document.status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                    {document.status === 'VERIFIED' ? (locale === 'ar' ? 'موثّق' : 'Verified') : (locale === 'ar' ? 'قيد المراجعة' : 'In review')}
                  </span>
                  <button type="button" className="rounded-lg border border-slate-200 px-2 py-1 text-[8px] font-bold text-slate-500 hover:bg-slate-50">{locale === 'ar' ? 'عرض' : 'View'}</button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'سجل الاعتماد' : 'Verification timeline'}</h2>
            <div className="mt-3 space-y-3">
              {timeline.map((event, index) => (
                <div key={event.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={cn('mt-1 h-2.5 w-2.5 rounded-full border-2', event.tone === 'emerald' ? 'border-emerald-500 bg-emerald-500' : event.tone === 'blue' ? 'border-blue-500 bg-white' : 'border-slate-300 bg-white')} />
                    {index < timeline.length - 1 && <span className="mt-1 w-px flex-1 bg-slate-100" />}
                  </div>
                  <div className="flex-1 pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p className="text-[10px] font-bold text-navy-900">{locale === 'ar' ? event.title : event.titleEn}</p>
                      <span className="text-[8px] text-slate-400">{event.date}</span>
                    </div>
                    <p className="text-[8px] text-slate-400">{event.actor}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><ShieldCheck className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'قائمة الامتثال' : 'Compliance checklist'}</h2>
            <div className="mt-2.5 space-y-1.5">
              {checklist.map((item) => (
                <div key={item.labelEn} className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  {item.done ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />}
                  <span className={cn('text-[9px] leading-4', item.done ? 'text-slate-500' : 'font-semibold text-amber-700')}>{locale === 'ar' ? item.label : item.labelEn}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-red-800"><AlertTriangle className="h-4 w-4" /> {locale === 'ar' ? 'تأمين ينتهي قريبًا' : 'Insurance expiring'}</h2>
            <p className="mt-1 text-[9px] leading-4 text-red-700">
              {locale === 'ar' ? 'شهادة التأمين المهني تنتهي في 31 ديسمبر 2026. ارفع النسخة المجددة قبل 15 ديسمبر للحفاظ على الاعتماد.' : 'The professional liability certificate expires 31 December 2026. Upload the renewal before 15 December to keep verification.'}
            </p>
            <button type="button" className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[9px] font-bold text-red-700 ring-1 ring-red-200">
              <Upload className="h-3 w-3" /> {locale === 'ar' ? 'رفع التجديد' : 'Upload renewal'}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Building2 className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'بيانات المؤسسة' : 'Organization details'}</h2>
            <div className="mt-2 space-y-1.5 text-[9px]">
              {[
                { label: locale === 'ar' ? 'الاسم القانوني' : 'Legal name', value: 'NABD Medical Center LLC' },
                { label: locale === 'ar' ? 'النوع' : 'Type', value: locale === 'ar' ? 'مركز طبي' : 'Medical center' },
                { label: locale === 'ar' ? 'المدينة' : 'City', value: locale === 'ar' ? 'صنعاء' : 'Sana’a' },
                { label: locale === 'ar' ? 'المالك' : 'Owner', value: 'د. سارة العبسي' },
                { label: locale === 'ar' ? 'البريد الرسمي' : 'Official email', value: 'owner@nabd.demo' },
              ].map((row) => (
                <div key={row.label} className="flex justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  <span className="text-slate-400">{row.label}</span><span className="text-end font-semibold text-navy-900">{row.value}</span>
                </div>
              ))}
            </div>
            <button type="button" className="mt-2 w-full rounded-lg border border-slate-200 py-1.5 text-[9px] font-bold text-navy-800">{locale === 'ar' ? 'طلب تعديل البيانات القانونية' : 'Request legal detail change'}</button>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-[9px] leading-4 text-blue-800">{locale === 'ar' ? 'اعتماد المؤسسة لا يعني اعتماد كل طبيب تلقائيًا. كل طبيب يمر بمراجعة ترخيص مستقلة.' : 'Organization verification does not automatically verify every doctor. Each doctor undergoes a separate license review.'}</p>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[9px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        {locale === 'ar' ? 'جميع المستندات مشفرة ومقيدة الوصول لفريق الامتثال فقط.' : 'All documents are encrypted and restricted to the compliance team only.'}
        <button type="button" className="ms-auto flex items-center gap-1 font-bold text-blue-600">{locale === 'ar' ? 'سياسة الاعتماد' : 'Verification policy'} <Arrow className="h-3 w-3" /></button>
      </div>
    </div>
  );
}
