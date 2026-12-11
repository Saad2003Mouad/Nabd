'use client';

import { useState } from 'react';
import { ShieldCheck, Lock, Eye, Clock, XCircle, Plus, CheckCircle2, History, Building2 } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { patientConsents } from '@/lib/demo-data';
import { localizePatientConsent } from '@/lib/demo-i18n';
import { formatDate } from '@/lib/format';

type Consent = (typeof patientConsents)[number];

const scopeOptions = [
  { value: 'ENCOUNTERS', ar: 'الزيارات السريرية', en: 'Clinical encounters' },
  { value: 'PRESCRIPTIONS', ar: 'الوصفات الطبية', en: 'Prescriptions' },
  { value: 'LABS', ar: 'نتائج المختبر', en: 'Lab results' },
  { value: 'IMAGING', ar: 'تقارير الأشعة', en: 'Imaging reports' },
  { value: 'DOCUMENTS', ar: 'المستندات الطبية', en: 'Medical documents' },
  { value: 'FULL_RECORD', ar: 'السجل الكامل', en: 'Full record' },
];

const auditTrail = [
  { id: 'a1', actor: 'د. أحمد الحداد', actorEn: 'Dr. Ahmed Alhaddad', org: 'مستشفى راحة', orgEn: 'Raha Hospital', action: 'فتح سجل الزيارة', actionEn: 'Opened visit record', time: 'قبل 18 يومًا', timeEn: '18 days ago', ip: '10.0.4.18' },
  { id: 'a2', actor: 'مختبر أمين الطبي', actorEn: 'Ameen Medical Lab', org: 'مختبر أمين', orgEn: 'Ameen Lab', action: 'إضافة نتيجة تحليل', actionEn: 'Added lab result', time: 'قبل 20 يومًا', timeEn: '20 days ago', ip: '10.0.4.22' },
  { id: 'a3', actor: 'أنت', actorEn: 'You', org: 'NABD', orgEn: 'NABD', action: 'منح موافقة لمستشفى راحة', actionEn: 'Granted consent to Raha Hospital', time: 'قبل 18 يومًا', timeEn: '18 days ago', ip: '—' },
  { id: 'a4', actor: 'عيادة السلام', actorEn: 'Salam Clinic', org: 'عيادة السلام', orgEn: 'Salam Clinic', action: 'محاولة وصول — موافقة منتهية', actionEn: 'Access attempt — expired consent', time: 'قبل 10 أيام', timeEn: '10 days ago', ip: '10.0.9.7' },
];

const organizationOptions = [
  { ar: 'مركز نبض الطبي', en: 'NABD Medical Center' },
  { ar: 'مستشفى راحة', en: 'Raha Hospital' },
  { ar: 'عيادة السلام التخصصية', en: 'Salam Specialist Clinic' },
  { ar: 'مختبر أمين الطبي', en: 'Ameen Medical Lab' },
];

export function ConsentCenter({ locale }: { locale: Locale }) {
  const [consents, setConsents] = useState<Consent[]>(patientConsents);
  const [scope, setScope] = useState('ENCOUNTERS');
  const [organization, setOrganization] = useState('مركز نبض الطبي');
  const [duration, setDuration] = useState('90');
  const [granted, setGranted] = useState(false);

  const active = consents.filter((item) => item.status === 'ACTIVE');
  const inactive = consents.filter((item) => item.status !== 'ACTIVE');

  function revoke(id: string) {
    setConsents((current) => current.map((item) => (item.id === id ? { ...item, status: 'EXPIRED' } : item)));
  }

  function grant(event: React.FormEvent) {
    event.preventDefault();
    const scopeLabel = scopeOptions.find((item) => item.value === scope);
    const organizationLabel = organizationOptions.find((item) => item.ar === organization);
    setConsents((current) => [
      {
        id: `consent_${Date.now()}`,
        organization: locale === 'ar' ? organization : organizationLabel?.en ?? organization,
        scope: locale === 'ar' ? scopeLabel?.ar ?? scope : scopeLabel?.en ?? scope,
        grantedAt: new Date(),
        expiresAt: new Date(Date.now() + Number(duration) * 86_400_000),
        status: 'ACTIVE',
      },
      ...current,
    ]);
    setGranted(true);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الخصوصية والموافقات' : 'Privacy & consent'}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {locale === 'ar' ? 'أنت من يقرر من يرى سجلك، وما يراه، ولأي مدة. يمكنك سحب أي موافقة في أي وقت.' : 'You decide who sees your record, what they see, and for how long. Revoke any consent anytime.'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><ShieldCheck className="h-4 w-4 text-emerald-500" /> {locale === 'ar' ? 'الموافقات النشطة' : 'Active consents'}</h2>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">{active.length} {locale === 'ar' ? 'نشطة' : 'active'}</span>
            </div>

            <div className="mt-3 space-y-2.5">
              {active.length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-[11px] text-slate-400">
                  {locale === 'ar' ? 'لا توجد موافقات نشطة حاليًا.' : 'No active consents right now.'}
                </p>
              )}
              {active.map((consent) => {
                const view = localizePatientConsent(consent, locale);
                return (
                <div key={consent.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-4 w-4" /></span>
                      <div>
                        <p className="text-xs font-bold text-navy-900">{view.organization}</p>
                        <p className="text-[9px] text-slate-400">{view.scope}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => revoke(consent.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-100 bg-red-50 px-2.5 text-[10px] font-bold text-red-600 transition hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" /> {locale === 'ar' ? 'سحب' : 'Revoke'}
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[9px] text-slate-400">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {locale === 'ar' ? 'مُنحت' : 'Granted'} {formatDate(consent.grantedAt, locale, { day: '2-digit', month: 'short' })}</span>
                    <span>{locale === 'ar' ? 'تنتهي' : 'Expires'} {formatDate(consent.expiresAt, locale, { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    <span className="flex items-center gap-1 text-emerald-600"><Eye className="h-3 w-3" /> {locale === 'ar' ? 'مقروء فقط' : 'Read only'}</span>
                  </div>
                </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><History className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'سجل الوصول' : 'Access history'}</h2>
            <p className="mt-0.5 text-[10px] text-slate-400">{locale === 'ar' ? 'كل فتح أو محاولة وصول إلى سجلك تُسجَّل.' : 'Every open or access attempt on your record is logged.'}</p>
            <div className="mt-3 divide-y divide-slate-100">
              {auditTrail.map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 py-2.5">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${entry.action.includes('محاولة') ? 'bg-red-400' : 'bg-emerald-400'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold text-navy-900">{locale === 'ar' ? entry.action : entry.actionEn}</p>
                    <p className="truncate text-[9px] text-slate-400">{locale === 'ar' ? entry.actor : entry.actorEn} · {locale === 'ar' ? entry.org : entry.orgEn} · IP {entry.ip}</p>
                  </div>
                  <span className="shrink-0 text-[9px] text-slate-400">{locale === 'ar' ? entry.time : entry.timeEn}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <form onSubmit={grant} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900"><Plus className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'منح موافقة جديدة' : 'Grant new consent'}</h2>
            <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'المؤسسة' : 'Organization'}
              <select value={organization} onChange={(event) => setOrganization(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-navy-800">
                {organizationOptions.map((item) => <option key={item.ar} value={item.ar}>{locale === 'ar' ? item.ar : item.en}</option>)}
              </select>
            </label>
            <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'نطاق الوصول' : 'Access scope'}
              <select value={scope} onChange={(event) => setScope(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-navy-800">
                {scopeOptions.map((item) => <option key={item.value} value={item.value}>{locale === 'ar' ? item.ar : item.en}</option>)}
              </select>
            </label>
            <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-slate-600">
              {locale === 'ar' ? 'مدة الوصول' : 'Access duration'}
              <select value={duration} onChange={(event) => setDuration(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-normal text-navy-800">
                <option value="30">{locale === 'ar' ? '30 يومًا' : '30 days'}</option>
                <option value="90">{locale === 'ar' ? '90 يومًا' : '90 days'}</option>
                <option value="180">{locale === 'ar' ? '6 أشهر' : '6 months'}</option>
                <option value="365">{locale === 'ar' ? 'سنة واحدة' : '1 year'}</option>
              </select>
            </label>
            <button type="submit" className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-xs font-bold text-white hover:bg-navy-900">
              <Lock className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تأكيد المنح' : 'Confirm grant'}
            </button>
            {granted && (
              <p className="mt-2 flex items-center justify-center gap-1 text-[10px] font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تم منح الموافقة' : 'Consent granted'}
              </p>
            )}
            <p className="mt-2 text-center text-[9px] leading-4 text-slate-400">
              {locale === 'ar' ? 'يمكنك سحبها في أي وقت من القائمة.' : 'You can revoke it anytime from the list.'}
            </p>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'موافقات منتهية' : 'Expired consents'}</h2>
            <div className="mt-3 space-y-2">
              {inactive.map((consent) => {
                const view = localizePatientConsent(consent, locale);
                return (
                <div key={consent.id} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-600">{view.organization}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">{view.scope} · {locale === 'ar' ? 'منتهية' : 'Expired'}</p>
                </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p className="text-[10px] leading-5 text-blue-800">
              {locale === 'ar' ? 'وفق سياسة الخصوصية، لا يمكن لأي مؤسسة رؤية سجلك دون موافقة نشطة، وأي محاولة وصول غير مصرح تُرفض وتُسجَّل.' : 'Under our privacy policy, no organization can see your record without active consent. Unauthorized attempts are denied and logged.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
