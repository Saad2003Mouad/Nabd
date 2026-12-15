'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Pill,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import { PortalModal } from './modal';

type ItemForm = {
  medicationName: string;
  dose: string;
  frequency: string;
  durationDays: string;
  instructions: string;
};

export type DraftPrescription = {
  id: string;
  createdAt: string;
  items: Array<{
    id: string;
    medicationName: string;
    dose: string | null;
    frequency: string | null;
    durationDays: number | null;
  }>;
};

type SafetyWarning = {
  key: string;
  severity: string;
  title: { ar: string; en: string };
  detail: { ar: string; en: string };
  recommendation: { ar: string; en: string };
};

const emptyItem = (): ItemForm => ({
  medicationName: '',
  dose: '',
  frequency: '',
  durationDays: '',
  instructions: '',
});

const fieldClass =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] outline-none focus:border-blue-400';

export function PrescriptionModal({
  organizationPatientId,
  locale,
  drafts,
  onClose,
}: {
  organizationPatientId: string;
  locale: 'ar' | 'en';
  drafts: DraftPrescription[];
  onClose: () => void;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [items, setItems] = useState<ItemForm[]>([emptyItem()]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<SafetyWarning[]>([]);
  const [needsAck, setNeedsAck] = useState(false);
  const [ack, setAck] = useState(false);
  const [pendingDraftId, setPendingDraftId] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<ItemForm>) {
    setItems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
    setNeedsAck(false);
    setPendingDraftId(null);
    setWarnings([]);
  }

  function removeItem(index: number) {
    setItems((current) => (current.length === 1 ? [emptyItem()] : current.filter((_, itemIndex) => itemIndex !== index)));
  }

  async function submit(issue: boolean) {
    const cleaned = items
      .map((item) => ({
        medicationName: item.medicationName.trim(),
        dose: item.dose.trim() || undefined,
        frequency: item.frequency.trim() || undefined,
        durationDays: item.durationDays ? Number(item.durationDays) : undefined,
        instructions: item.instructions.trim() || undefined,
      }))
      .filter((item) => item.medicationName.length >= 2);
    if (!cleaned.length) {
      setError(ar ? 'أضف دواءً واحدًا على الأقل.' : 'Add at least one medicine.');
      return;
    }
    setBusy(issue ? 'issue' : 'draft');
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/patients/${organizationPatientId}/prescriptions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          items: cleaned,
          notes: notes.trim() || undefined,
          issue,
          acknowledgeSafety: issue && needsAck ? ack : false,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (payload?.error?.code === 'SAFETY_REVIEW_REQUIRED') {
          setWarnings(payload.error.details?.warnings ?? []);
          setNeedsAck(true);
          setPendingDraftId(null);
          setAck(false);
          setError(
            ar
              ? 'راجع التحذيرات عالية الخطورة أدناه. إن قررت المتابعة، أكّد أنك راجعت التحذيرات ثم أعد الإصدار.'
              : 'Review the high-severity warnings below. If you decide to proceed, confirm that you reviewed them and issue again.',
          );
          return;
        }
        throw new Error(payload?.error?.message || (ar ? 'تعذر حفظ الوصفة.' : 'Could not save the prescription.'));
      }
      setNeedsAck(false);
      setPendingDraftId(null);
      setWarnings([]);
      router.refresh();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الوصفة.' : 'Could not save the prescription.');
    } finally {
      setBusy('');
    }
  }

  async function updateDraft(id: string, action: 'ISSUE' | 'CANCEL', acknowledged = false) {
    if (action === 'CANCEL' && !window.confirm(ar ? 'إلغاء هذه المسودة؟' : 'Cancel this draft?')) return;
    setBusy(`${action}:${id}`);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/prescriptions/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, acknowledgeSafety: acknowledged }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (payload?.error?.code === 'SAFETY_REVIEW_REQUIRED') {
          setWarnings(payload.error.details?.warnings ?? []);
          setNeedsAck(true);
          setPendingDraftId(id);
          setAck(false);
          setError(
            ar
              ? 'هذه المسودة تحتوي تحذيرًا عالي الخطورة. راجع التحذيرات، ثم أكّد المراجعة وأعد الإصدار.'
              : 'This draft has a high-severity warning. Review it, confirm your review, then issue again.',
          );
          return;
        }
        throw new Error(payload?.error?.message || (ar ? 'تعذر تحديث الوصفة.' : 'Could not update the prescription.'));
      }
      setNeedsAck(false);
      setPendingDraftId(null);
      setWarnings([]);
      setAck(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الوصفة.' : 'Could not update the prescription.');
    } finally {
      setBusy('');
    }
  }

  return (
    <PortalModal
      title={ar ? 'وصفة طبية' : 'Prescription'}
      subtitle={ar ? 'تُحفظ الوصفة كمسودة أو تُصدر بعد مراجعة التحذيرات. لا تصدر الوصفة تلقائيًا.' : 'Save as a draft or issue after reviewing warnings. Nothing is prescribed automatically.'}
      icon={<Pill className="h-4 w-4 text-violet-300" />}
      locale={locale}
      onClose={onClose}
      width="max-w-3xl"
    >
      <div className="space-y-3">
        {drafts.length ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[9px] font-bold text-slate-600">{ar ? 'مسودات غير مصدرة' : 'Unissued drafts'}</p>
            <div className="mt-2 space-y-1.5">
              {drafts.map((draft) => (
                <div key={draft.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2">
                  <p className="min-w-0 flex-1 truncate text-[9px] text-slate-600">
                    {draft.items.map((item) => `${item.medicationName}${item.dose ? ` ${item.dose}` : ''}`).join(' · ')}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={busy === `ISSUE:${draft.id}` || (pendingDraftId === draft.id && !ack)} onClick={() => updateDraft(draft.id, 'ISSUE', pendingDraftId === draft.id ? ack : false)} className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2 text-[8px] font-bold text-white disabled:opacity-50">
                      {busy === `ISSUE:${draft.id}` ? <Loader2 className="h-3 w-3 animate-spin" /> : pendingDraftId === draft.id && needsAck ? <ShieldAlert className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                      {pendingDraftId === draft.id && needsAck ? (ar ? 'إصدار مع تأكيد' : 'Issue with confirmation') : ar ? 'إصدار' : 'Issue'}
                    </button>
                    <button type="button" disabled={busy === `CANCEL:${draft.id}`} onClick={() => updateDraft(draft.id, 'CANCEL')} className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 px-2 text-[8px] font-bold text-rose-600 disabled:opacity-50">
                      <XCircle className="h-3 w-3" /> {ar ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[9px] font-bold text-slate-500">{ar ? `الدواء ${index + 1}` : `Medicine ${index + 1}`}</p>
                {items.length > 1 ? (
                  <button type="button" onClick={() => removeItem(index)} className="rounded-lg p-1 text-rose-500" aria-label={ar ? 'حذف' : 'Remove'}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-4">
                <label className="sm:col-span-2"><span className="text-[8px] font-bold text-slate-400">{ar ? 'اسم الدواء' : 'Medicine name'}</span>
                  <input value={item.medicationName} onChange={(event) => updateItem(index, { medicationName: event.target.value })} maxLength={200} className={`mt-0.5 ${fieldClass}`} placeholder={ar ? 'مثال: أموكسيسيلين' : 'e.g. amoxicillin'} />
                </label>
                <label><span className="text-[8px] font-bold text-slate-400">{ar ? 'الجرعة' : 'Dose'}</span>
                  <input value={item.dose} onChange={(event) => updateItem(index, { dose: event.target.value })} maxLength={80} className={`mt-0.5 ${fieldClass}`} placeholder="500mg" />
                </label>
                <label><span className="text-[8px] font-bold text-slate-400">{ar ? 'التكرار' : 'Frequency'}</span>
                  <input value={item.frequency} onChange={(event) => updateItem(index, { frequency: event.target.value })} maxLength={120} className={`mt-0.5 ${fieldClass}`} placeholder={ar ? 'كل 8 ساعات' : 'every 8 hours'} />
                </label>
                <label><span className="text-[8px] font-bold text-slate-400">{ar ? 'المدة (أيام)' : 'Duration (days)'}</span>
                  <input type="number" min={1} max={365} value={item.durationDays} onChange={(event) => updateItem(index, { durationDays: event.target.value })} className={`mt-0.5 ${fieldClass}`} />
                </label>
                <label className="sm:col-span-3"><span className="text-[8px] font-bold text-slate-400">{ar ? 'تعليمات للمريض (اختياري)' : 'Patient instructions (optional)'}</span>
                  <input value={item.instructions} onChange={(event) => updateItem(index, { instructions: event.target.value })} maxLength={500} className={`mt-0.5 ${fieldClass}`} />
                </label>
              </div>
            </div>
          ))}
        </div>

        <button type="button" onClick={() => setItems((current) => [...current, emptyItem()])} className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 text-[9px] font-bold text-slate-500">
          <Plus className="h-3 w-3" /> {ar ? 'إضافة دواء آخر' : 'Add another medicine'}
        </button>

        <label className="block">
          <span className="text-[9px] font-bold text-slate-600">{ar ? 'ملاحظات الوصفة (اختياري)' : 'Prescription notes (optional)'}</span>
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={2000} className={`mt-1 ${fieldClass}`} />
        </label>

        {warnings.length ? (
          <div className="space-y-2">
            {warnings.map((warning) => (
              <div key={warning.key} className={cn('rounded-xl border p-3', warning.severity === 'high' ? 'border-rose-200 bg-rose-50' : 'border-amber-200 bg-amber-50')}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold text-navy-900"><ShieldAlert className="h-3.5 w-3.5" />{warning.title[locale]}</p>
                <p className="mt-1 text-[9px] leading-5 text-slate-700">{warning.detail[locale]}</p>
                <p className="mt-1 text-[9px] font-semibold leading-5 text-navy-800">{warning.recommendation[locale]}</p>
              </div>
            ))}
            <label className="flex items-start gap-2 rounded-xl border border-rose-200 bg-white p-3 text-[9px] leading-5 text-rose-900">
              <input type="checkbox" checked={ack} onChange={(event) => setAck(event.target.checked)} className="mt-0.5" />
              {ar ? 'راجعت هذه التحذيرات سريريًا وأتحمل قرار الإصدار باسمي.' : 'I clinically reviewed these warnings and take responsibility for issuing under my name.'}
            </label>
          </div>
        ) : null}

        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-[9px] leading-5 text-blue-900">
          <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'حدود فحص السلامة' : 'Safety check limits'}</p>
          <p className="mt-1">
            {ar
              ? 'يفحص النظام الحساسيات المسجلة وقواعد تفاعل أولية محدودة. غياب التحذير لا يعني انعدام الخطر، والقرار النهائي والجرعة مسؤولية الطبيب.'
              : 'The system checks recorded allergies and a limited starter interaction rule set. No warning does not mean no risk; dosing and the final decision remain the doctor’s responsibility.'}
          </p>
        </div>

        {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] leading-5 text-rose-700">{error}</p> : null}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">{ar ? 'إغلاق' : 'Close'}</button>
          <button type="button" onClick={() => submit(false)} disabled={busy === 'draft'} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
            {busy === 'draft' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pill className="h-3.5 w-3.5" />}
            {ar ? 'حفظ كمسودة' : 'Save draft'}
          </button>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={busy === 'issue' || (needsAck && !ack)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-50"
          >
            {busy === 'issue' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : needsAck ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {needsAck ? (ar ? 'إصدار مع تأكيد المراجعة' : 'Issue with acknowledgement') : (ar ? 'إصدار الوصفة' : 'Issue prescription')}
          </button>
        </div>
      </div>
    </PortalModal>
  );
}
