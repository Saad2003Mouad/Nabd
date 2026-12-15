'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, PenLine, Save, ShieldCheck, Stethoscope } from 'lucide-react';
import { PortalModal } from './modal';

export type EncounterDraft = {
  id: string;
  status: string;
  chiefComplaint: string | null;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  diagnoses: Array<{ id: string; description: string }>;
  createdAt: string;
};

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-6 outline-none focus:border-blue-400 focus:bg-white';

export function EncounterModal({
  organizationPatientId,
  locale,
  initialEncounter,
  onClose,
}: {
  organizationPatientId: string;
  locale: 'ar' | 'en';
  initialEncounter: EncounterDraft | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [encounter, setEncounter] = useState<EncounterDraft | null>(initialEncounter);
  const [loading, setLoading] = useState(!initialEncounter);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const [form, setForm] = useState({
    chiefComplaint: initialEncounter?.chiefComplaint ?? '',
    subjective: initialEncounter?.subjective ?? '',
    objective: initialEncounter?.objective ?? '',
    assessment: initialEncounter?.assessment ?? '',
    plan: initialEncounter?.plan ?? '',
    diagnoses: initialEncounter?.diagnoses.map((item) => item.description).join('\n') ?? '',
  });

  useEffect(() => {
    if (initialEncounter) return;
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch(`/api/v1/doctor/patients/${organizationPatientId}/encounter`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.error?.message || (ar ? 'تعذر بدء الزيارة.' : 'Could not start the visit.'));
        }
        if (!active) return;
        const row = payload.data.encounter as EncounterDraft;
        setEncounter(row);
        setForm({
          chiefComplaint: row.chiefComplaint ?? '',
          subjective: row.subjective ?? '',
          objective: row.objective ?? '',
          assessment: row.assessment ?? '',
          plan: row.plan ?? '',
          diagnoses: row.diagnoses?.map((item) => item.description).join('\n') ?? '',
        });
        router.refresh();
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : ar ? 'تعذر بدء الزيارة.' : 'Could not start the visit.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // The modal creates the draft once; locale and router are stable inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationPatientId]);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setSaved('');
  }

  async function submit(action: 'SAVE' | 'SIGN') {
    if (!encounter) return;
    if (action === 'SIGN') {
      const confirmed = window.confirm(
        ar
          ? 'التوقيع يجعل الزيارة جزءًا من السجل الدائم ولا يمكن تعديلها بعده. هل راجعت المحتوى وتوقّعه بنفسك؟'
          : 'Signing makes this visit part of the permanent record and cannot be edited afterwards. Have you reviewed the content and are signing it yourself?',
      );
      if (!confirmed) return;
    }
    setSaving(true);
    setError('');
    setSaved('');
    try {
      const diagnoses = form.diagnoses
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);
      const response = await fetch(`/api/v1/doctor/encounters/${encounter.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action,
          chiefComplaint: form.chiefComplaint,
          subjective: form.subjective,
          objective: form.objective,
          assessment: form.assessment,
          plan: form.plan,
          diagnoses,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message || (ar ? 'تعذر حفظ الزيارة.' : 'Could not save the visit.'));
      }
      router.refresh();
      if (action === 'SIGN') {
        onClose();
      } else {
        setSaved(ar ? 'حُفظت المسودة. الزيارة غير موقعة بعد.' : 'Draft saved. The visit is not signed yet.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الزيارة.' : 'Could not save the visit.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <PortalModal
      title={ar ? 'الزيارة السريرية' : 'Clinical visit'}
      subtitle={ar ? 'وثّق الشكوى والتقييم والخطة. التوقيع يبقى قرارك الصريح.' : 'Document the complaint, assessment, and plan. Signing remains your explicit decision.'}
      icon={<Stethoscope className="h-4 w-4 text-emerald-300" />}
      locale={locale}
      onClose={onClose}
      width="max-w-3xl"
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-[11px] text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> {ar ? 'جاهز للزيارة…' : 'Preparing the visit…'}
        </div>
      ) : !encounter ? (
        <p className="py-8 text-center text-[11px] text-rose-600">{error || (ar ? 'تعذر فتح الزيارة.' : 'Could not open the visit.')}</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[9px] leading-5 text-amber-900">
            <span className="flex items-center gap-1.5 font-bold">
              <PenLine className="h-3.5 w-3.5" />
              {ar ? 'مسودة غير موقعة' : 'Unsigned draft'}
            </span>
            <span>{ar ? 'لن تدخل السجل الدائم حتى توقّعها بنفسك.' : 'It does not enter the permanent record until you sign it.'}</span>
          </div>

          <label className="block">
            <span className="text-[10px] font-bold text-slate-600">{ar ? 'الشكوى الرئيسية' : 'Chief complaint'}</span>
            <input value={form.chiefComplaint} onChange={(event) => update('chiefComplaint', event.target.value)} maxLength={2000} className={`mt-1 ${fieldClass}`} placeholder={ar ? 'مثال: ألم صدر منذ يومين' : 'e.g. chest pain for two days'} />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-bold text-slate-600">{ar ? 'القصة المرضية (Subjective)' : 'Subjective'}</span>
              <textarea value={form.subjective} onChange={(event) => update('subjective', event.target.value)} rows={4} maxLength={8000} className={`mt-1 ${fieldClass}`} />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold text-slate-600">{ar ? 'الفحص السريري (Objective)' : 'Objective'}</span>
              <textarea value={form.objective} onChange={(event) => update('objective', event.target.value)} rows={4} maxLength={8000} className={`mt-1 ${fieldClass}`} placeholder={ar ? 'العلامات الحيوية والفحص…' : 'Vitals and examination…'} />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-bold text-slate-600">{ar ? 'التشخيصات (سطر لكل تشخيص)' : 'Diagnoses (one per line)'}</span>
            <textarea value={form.diagnoses} onChange={(event) => update('diagnoses', event.target.value)} rows={2} className={`mt-1 ${fieldClass}`} placeholder={ar ? 'مثال: ارتفاع ضغط الدم' : 'e.g. Hypertension'} />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-bold text-slate-600">{ar ? 'التقييم' : 'Assessment'}</span>
              <textarea value={form.assessment} onChange={(event) => update('assessment', event.target.value)} rows={4} maxLength={5000} className={`mt-1 ${fieldClass}`} />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold text-slate-600">{ar ? 'الخطة' : 'Plan'}</span>
              <textarea value={form.plan} onChange={(event) => update('plan', event.target.value)} rows={4} maxLength={5000} className={`mt-1 ${fieldClass}`} placeholder={ar ? 'الخطة العلاجية والمراجعة…' : 'Treatment and follow-up plan…'} />
            </label>
          </div>

          {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}
          {saved ? <p role="status" className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />{saved}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <p className="flex items-center gap-1 text-[8px] text-slate-400">
              <ShieldCheck className="h-3 w-3" /> {ar ? 'كل حفظ وتوقيع يُسجل في تدقيق المؤسسة باسمك.' : 'Every save and signature is audited under your name.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">{ar ? 'إغلاق' : 'Close'}</button>
              <button type="button" onClick={() => submit('SAVE')} disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {ar ? 'حفظ المسودة' : 'Save draft'}
              </button>
              <button type="button" onClick={() => submit('SIGN')} disabled={saving} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {ar ? 'توقيع الزيارة' : 'Sign visit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalModal>
  );
}
