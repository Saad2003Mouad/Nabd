'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  FlaskConical,
  Loader2,
  Pill,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';

type EmergencyProfile = {
  file: {
    fileNumber: string;
    organizationId: string;
    organizationName: string;
    timezone: string;
  };
  patient: {
    name: string;
    phone: string | null;
    dateOfBirth: string | null;
    gender: string;
    bloodType: string | null;
    emergencyName: string | null;
    emergencyPhone: string | null;
    city: string | null;
  };
  allergies: Array<{ id: string; substance: string; reaction: string | null; severity: string | null }>;
  conditions: Array<{ id: string; code: string | null; name: string; onsetDate: string | null }>;
  medications: Array<{ id: string; name: string; dose: string | null; frequency: string | null; route: string | null }>;
  flaggedLabs: Array<{
    id: string;
    orderedAt: string;
    resultedAt: string | null;
    results: Array<{ id: string; testName: string; value: string; unit: string | null; referenceRange: string | null; flag: string | null }>;
  }>;
  generatedAt: string;
};

type AccessResult = {
  access: { id: string; reason: string; scope: string[]; status: string; createdAt: string; expiresAt: string };
  profile: EmergencyProfile;
};

function age(dateOfBirth: string | null) {
  if (!dateOfBirth) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60_000)));
}

function formatDateTime(value: string, locale: 'ar' | 'en') {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    numberingSystem: 'latn',
  }).format(new Date(value));
}

export function EmergencyAccessButton({
  organizationPatientId,
  patientName,
  fileNumber,
  locale,
}: {
  organizationPatientId: string;
  patientName: string;
  fileNumber: string;
  locale: 'ar' | 'en';
}) {
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AccessResult | null>(null);

  function close() {
    setOpen(false);
    setResult(null);
    setReason('');
    setError('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 10) {
      setError(ar ? 'اذكر سببًا واضحًا لا يقل عن 10 أحرف.' : 'Give a clear reason of at least 10 characters.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/emergency/access', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ organizationPatientId, reason: reason.trim() }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message || (ar ? 'تعذر تسجيل الوصول الطارئ.' : 'Could not record emergency access.'));
      }
      setResult(payload.data as AccessResult);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تسجيل الوصول الطارئ.' : 'Could not record emergency access.');
    } finally {
      setLoading(false);
    }
  }

  const profile = result?.profile;
  const patientAge = profile ? age(profile.patient.dateOfBirth) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[9px] font-bold text-rose-700"
      >
        <ShieldAlert className="h-3.5 w-3.5" />
        {ar ? 'وصول طارئ' : 'Emergency access'}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-navy-950/60 p-3 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-white/10 bg-navy-900 px-4 py-3 text-white">
              <div>
                <p className="flex items-center gap-2 text-sm font-extrabold">
                  <ShieldAlert className="h-4 w-4 text-rose-300" />
                  {ar ? 'الملف الطارئ' : 'Emergency profile'}
                </p>
                <p className="mt-0.5 text-[10px] text-blue-100/80">
                  {patientName} · {fileNumber}
                  {profile ? ` · ${profile.file.organizationName}` : ''}
                </p>
              </div>
              <button type="button" onClick={close} className="rounded-lg bg-white/10 p-1.5 text-white/80 hover:bg-white/20" aria-label={ar ? 'إغلاق' : 'Close'}>
                <X className="h-4 w-4" />
              </button>
            </div>

            {!result ? (
              <form onSubmit={submit} className="space-y-4 p-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-5 text-amber-900">
                  <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'وصول استثنائي مُسجَّل' : 'Logged exceptional access'}</p>
                  <p className="mt-1">
                    {ar
                      ? 'سيُسجَّل هذا الفتح مع سببك ووقته، ويُراجع لاحقًا من إدارة المؤسسة. استخدمه فقط عند الحاجة السريرية العاجلة، وستكون الصلاحية لمدة 30 دقيقة.'
                      : 'This open will be recorded with your reason and time, then reviewed by organization administrators. Use it only for an urgent clinical need; access lasts 30 minutes.'}
                  </p>
                </div>
                <label className="block">
                  <span className="text-[10px] font-bold text-navy-900">{ar ? 'سبب الوصول الطارئ' : 'Emergency access reason'}</span>
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={4}
                    maxLength={500}
                    required
                    minLength={10}
                    placeholder={ar ? 'مثال: مريض غير واعٍ في الطوارئ، أحتاج الحساسية والأدوية الحالية فورًا.' : 'Example: Unresponsive patient in the emergency room; I need allergies and current medications now.'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-6 outline-none focus:border-blue-400 focus:bg-white"
                  />
                </label>
                {error ? <p className="text-[10px] font-semibold text-rose-600">{error}</p> : null}
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={close} className="h-9 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">{ar ? 'إلغاء' : 'Cancel'}</button>
                  <button type="submit" disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-[10px] font-bold text-white disabled:opacity-60">
                    {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                    {ar ? 'فتح الملف الطارئ' : 'Open emergency profile'}
                  </button>
                </div>
              </form>
            ) : profile ? (
              <div className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50 p-3 text-[9px] text-rose-900">
                  <p className="font-bold">{ar ? 'تم تسجيل الوصول' : 'Access recorded'} · {formatDateTime(result.access.createdAt, locale)}</p>
                  <p>{ar ? 'ينتهي' : 'Expires'} {formatDateTime(result.access.expiresAt, locale)}</p>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-600"><UserRound className="h-4 w-4" /></span>
                    <div>
                      <p className="text-sm font-extrabold text-navy-900">{profile.patient.name}</p>
                      <p className="text-[9px] text-slate-500">
                        {patientAge !== null ? `${patientAge} ${ar ? 'سنة' : 'yrs'}` : ar ? 'العمر غير محدد' : 'Age unknown'}
                        {profile.patient.bloodType ? ` · ${ar ? 'فصيلة الدم' : 'Blood type'} ${profile.patient.bloodType}` : ''}
                        {profile.patient.city ? ` · ${profile.patient.city}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 grid gap-1.5 text-[10px] text-slate-600 sm:grid-cols-2">
                    <p>{ar ? 'هاتف المريض' : 'Patient phone'}: {profile.patient.phone || '—'}</p>
                    <p className="font-bold text-rose-700">{ar ? 'جهة الاتصال الطارئة' : 'Emergency contact'}: {profile.patient.emergencyName || '—'}{profile.patient.emergencyPhone ? ` · ${profile.patient.emergencyPhone}` : ''}</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <section className="rounded-xl border border-rose-100 bg-rose-50/40 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-rose-700"><AlertTriangle className="h-3.5 w-3.5" />{ar ? 'الحساسية' : 'Allergies'} ({profile.allergies.length})</p>
                    {profile.allergies.length ? (
                      <ul className="mt-2 space-y-1.5">
                        {profile.allergies.map((item) => (
                          <li key={item.id} className="text-[10px] text-rose-900">
                            <span className="font-bold">{item.substance}</span>
                            {item.reaction ? ` · ${item.reaction}` : ''}
                            {item.severity ? ` · ${item.severity}` : ''}
                          </li>
                        ))}
                      </ul>
                    ) : <p className="mt-2 text-[9px] text-slate-400">{ar ? 'لا حساسية مسجلة في هذا الملف.' : 'No allergy recorded in this file.'}</p>}
                  </section>

                  <section className="rounded-xl border border-amber-100 bg-amber-50/40 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-amber-800"><UserRound className="h-3.5 w-3.5" />{ar ? 'الحالات النشطة' : 'Active conditions'} ({profile.conditions.length})</p>
                    {profile.conditions.length ? (
                      <ul className="mt-2 space-y-1.5">
                        {profile.conditions.map((item) => (
                          <li key={item.id} className="text-[10px] text-amber-900">{item.name}{item.code ? ` · ${item.code}` : ''}</li>
                        ))}
                      </ul>
                    ) : <p className="mt-2 text-[9px] text-slate-400">{ar ? 'لا حالات نشطة مسجلة.' : 'No active conditions recorded.'}</p>}
                  </section>

                  <section className="rounded-xl border border-violet-100 bg-violet-50/40 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-violet-800"><Pill className="h-3.5 w-3.5" />{ar ? 'الأدوية الحالية' : 'Current medications'} ({profile.medications.length})</p>
                    {profile.medications.length ? (
                      <ul className="mt-2 space-y-1.5">
                        {profile.medications.map((item) => (
                          <li key={item.id} className="text-[10px] text-violet-900">{item.name}{item.dose ? ` · ${item.dose}` : ''}{item.frequency ? ` · ${item.frequency}` : ''}</li>
                        ))}
                      </ul>
                    ) : <p className="mt-2 text-[9px] text-slate-400">{ar ? 'لا أدوية نشطة مسجلة.' : 'No active medications recorded.'}</p>}
                  </section>

                  <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-slate-700"><FlaskConical className="h-3.5 w-3.5" />{ar ? 'أحدث نتائج مختبرية غير طبيعية' : 'Latest flagged lab results'}</p>
                    {profile.flaggedLabs.length ? (
                      <div className="mt-2 space-y-2">
                        {profile.flaggedLabs.map((order) => (
                          <div key={order.id}>
                            <p className="text-[8px] text-slate-400">{formatDateTime(order.resultedAt || order.orderedAt, locale)}</p>
                            <ul className="mt-1 space-y-0.5">
                              {order.results.map((item) => (
                                <li key={item.id} className="flex justify-between gap-2 text-[9px] text-slate-700">
                                  <span>{item.testName}</span>
                                  <span className="font-bold">{item.value} {item.unit || ''}{item.flag ? ` (${item.flag})` : ''}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : <p className="mt-2 text-[9px] text-slate-400">{ar ? 'لا نتائج غير طبيعية حديثة.' : 'No recent flagged results.'}</p>}
                  </section>
                </div>

                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-[9px] leading-5 text-blue-900">
                  <p className="font-bold">{ar ? 'نطاق هذا الوصول' : 'Access scope'}</p>
                  <p className="mt-1">
                    {ar
                      ? 'يعرض هذا الملف بيانات المؤسسة المحددة فقط: الهوية، الحساسية، الحالات النشطة، الأدوية، وآخر النتائج المختبرية الموسومة. لا يفتح ملفات مؤسسات أخرى.'
                      : 'This view shows only data from the selected organization: identity, allergies, active conditions, medications, and latest flagged lab results. It does not open files from other organizations.'}
                  </p>
                  <p className="mt-1 font-semibold">{ar ? 'السبب المسجل' : 'Recorded reason'}: {result.access.reason}</p>
                </div>

                <div className="flex justify-end">
                  <button type="button" onClick={close} className="h-9 rounded-lg bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'إغلاق' : 'Close'}</button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
