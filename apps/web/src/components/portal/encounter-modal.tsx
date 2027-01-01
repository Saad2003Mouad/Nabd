'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Lightbulb, Loader2, PenLine, Save, ShieldCheck, Stethoscope, X } from 'lucide-react';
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

type AiDraft = {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  missingInformation: string[];
  flags: string[];
  model: string;
  promptVersion: string;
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
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiConsentNeeded, setAiConsentNeeded] = useState(false);
  const [aiConsentBusy, setAiConsentBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState<AiDraft | null>(null);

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

  async function generateAiDraft() {
    if (!encounter) return;
    setAiBusy(true);
    setAiError('');
    setAiDraft(null);
    try {
      const diagnoses = form.diagnoses
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);
      const response = await fetch(`/api/v1/doctor/encounters/${encounter.id}/documentation-draft`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          locale,
          current: {
            chiefComplaint: form.chiefComplaint,
            subjective: form.subjective,
            objective: form.objective,
            assessment: form.assessment,
            plan: form.plan,
            diagnoses,
          },
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (payload?.error?.code === 'AI_PHI_CONSENT_REQUIRED') {
          setAiConsentNeeded(true);
        }
        throw new Error(
          payload?.error?.message ||
            (ar ? 'تعذر توليد مسودة بالذكاء الاصطناعي.' : 'Could not generate an AI draft.'),
        );
      }
      setAiConsentNeeded(false);
      const data = payload.data;
      setAiDraft({
        subjective: data.draft.subjective ?? '',
        objective: data.draft.objective ?? '',
        assessment: data.draft.assessment ?? '',
        plan: data.draft.plan ?? '',
        missingInformation: data.draft.missingInformation ?? [],
        flags: data.draft.flags ?? [],
        model: data.model ?? '',
        promptVersion: data.promptVersion ?? '',
      });
    } catch (caught) {
      setAiError(
        caught instanceof Error ? caught.message : ar ? 'تعذر توليد مسودة بالذكاء الاصطناعي.' : 'Could not generate an AI draft.',
      );
    } finally {
      setAiBusy(false);
    }
  }

  async function grantDocumentationConsentAndRetry() {
    setAiConsentBusy(true);
    setAiError('');
    try {
      const res = await fetch('/api/v1/ai/consent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ scope: 'DOCUMENTATION', accepted: true }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message || (ar ? 'تعذر تسجيل الموافقة.' : 'Could not grant consent.'));
      }
      setAiConsentNeeded(false);
      await generateAiDraft();
    } catch (caught) {
      setAiError(caught instanceof Error ? caught.message : ar ? 'تعذر تسجيل الموافقة.' : 'Could not grant consent.');
    } finally {
      setAiConsentBusy(false);
    }
  }

  function applyAiDraft() {
    if (!aiDraft) return;
    setForm((current) => ({
      ...current,
      subjective: aiDraft.subjective,
      objective: aiDraft.objective,
      assessment: aiDraft.assessment,
      plan: aiDraft.plan,
    }));
    setAiDraft(null);
    setError('');
    setSaved(
      ar
        ? 'طُبّقت المسودة على الحقول. راجع كل جملة وعدّلها قبل الحفظ، ثم وقّع بنفسك.'
        : 'The draft was applied to the fields. Review and edit every line before saving, then sign yourself.',
    );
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

          {aiDraft ? (
            <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-violet-900">
                  <Lightbulb className="h-3.5 w-3.5" />
                  {ar ? 'مسودة مساعدة للمراجعة' : 'Assistance draft for review'}
                </p>
                <button type="button" onClick={() => setAiDraft(null)} className="grid h-6 w-6 place-items-center rounded-md text-violet-500 hover:bg-violet-100" aria-label={ar ? 'تجاهل المسودة' : 'Discard draft'}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-[9px] leading-5 text-violet-800/80">
                {ar
                  ? 'هذا نص مقترح من نموذج لغوي اعتمادًا على المعطيات المرسلة فقط. لم يُحفظ بعد، ولا يُعد موقّعًا أو مراجَعًا. راجع كل جملة قبل التطبيق.'
                  : 'This text is suggested by a language model using only the supplied facts. It is not saved and is not signed or reviewed. Check every line before applying.'}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {([
                  ['subjective', ar ? 'القصة المرضية' : 'Subjective'],
                  ['objective', ar ? 'الفحص السريري' : 'Objective'],
                  ['assessment', ar ? 'التقييم' : 'Assessment'],
                  ['plan', ar ? 'الخطة' : 'Plan'],
                ] as const).map(([field, label]) => (
                  <div key={field} className="rounded-lg border border-violet-100 bg-white p-2">
                    <p className="text-[8px] font-bold text-violet-700">{label}</p>
                    <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap text-[9px] leading-5 text-slate-600">
                      {aiDraft[field] || (ar ? 'غير موثق.' : 'Not documented.')}
                    </p>
                  </div>
                ))}
              </div>
              {aiDraft.missingInformation.length ? (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2">
                  <p className="text-[8px] font-bold text-amber-800">{ar ? 'معلومات ناقصة تحتاج سؤالك للمريض' : 'Missing information to ask about'}</p>
                  <ul className="mt-1 list-inside list-disc text-[9px] leading-5 text-amber-900">
                    {aiDraft.missingInformation.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
              ) : null}
              {aiDraft.flags.length ? (
                <div className="mt-2 flex flex-wrap gap-1">
                  {aiDraft.flags.map((item) => <span key={item} className="rounded-full bg-rose-100 px-2 py-0.5 text-[8px] font-bold text-rose-800">{item}</span>)}
                </div>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-violet-100 pt-2">
                <p className="text-[8px] text-violet-500">{aiDraft.model ? `${aiDraft.model} · ${aiDraft.promptVersion}` : ''}</p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setAiDraft(null)} className="h-8 rounded-lg border border-violet-200 px-2.5 text-[9px] font-bold text-violet-700">{ar ? 'تجاهل' : 'Discard'}</button>
                  <button type="button" onClick={applyAiDraft} className="inline-flex h-8 items-center gap-1 rounded-lg bg-violet-700 px-2.5 text-[9px] font-bold text-white"><CheckCircle2 className="h-3 w-3" />{ar ? 'تطبيق على الحقول' : 'Apply to fields'}</button>
                </div>
              </div>
            </div>
          ) : null}

          {aiError ? (
            <div role="alert" className="space-y-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-[10px] text-violet-900">
              <p>{aiError}</p>
              {aiConsentNeeded ? (
                <button
                  type="button"
                  onClick={grantDocumentationConsentAndRetry}
                  disabled={aiConsentBusy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-700 px-3 text-[10px] font-bold text-white disabled:opacity-60"
                >
                  {aiConsentBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
                  {ar ? 'تسجيل الموافقة الخادمية لنطاق التوثيق وإعادة المحاولة' : 'Grant server DOCUMENTATION consent & retry'}
                </button>
              ) : null}
            </div>
          ) : null}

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
              <button type="button" onClick={generateAiDraft} disabled={saving || aiBusy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 text-[10px] font-bold text-violet-700 disabled:opacity-60">
                {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lightbulb className="h-3.5 w-3.5" />}
                {ar ? 'مسودة مساعدة' : 'Assist draft'}
              </button>
              <button type="button" onClick={() => submit('SAVE')} disabled={saving || aiBusy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {ar ? 'حفظ المسودة' : 'Save draft'}
              </button>
              <button type="button" onClick={() => submit('SIGN')} disabled={saving || aiBusy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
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
