'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FlaskConical, Loader2, Plus, ScanLine, ShieldCheck } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import { PortalModal } from './modal';

const COMMON_TESTS = [
  'CBC',
  'CMP',
  'BMP',
  'HbA1c',
  'Lipid panel',
  'TSH',
  'Creatinine',
  'Potassium',
  'Sodium',
  'INR',
  'CRP',
  'Urinalysis',
  'Vitamin D',
  'Ferritin',
  'Blood culture',
];

const MODALITIES = ['X-ray', 'CT', 'MRI', 'Ultrasound', 'Mammography', 'Fluoroscopy', 'PET-CT', 'DEXA'];

const fieldClass =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] outline-none focus:border-blue-400';

function PrioritySelect({ value, onChange, ar }: { value: string; onChange: (value: string) => void; ar: boolean }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
      <option value="ROUTINE">{ar ? 'اعتيادية' : 'Routine'}</option>
      <option value="URGENT">{ar ? 'عاجلة' : 'Urgent'}</option>
      <option value="STAT">{ar ? 'فورية STAT' : 'STAT'}</option>
    </select>
  );
}

export function LabOrderModal({
  organizationPatientId,
  locale,
  onClose,
}: {
  organizationPatientId: string;
  locale: 'ar' | 'en';
  onClose: () => void;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState('');
  const [priority, setPriority] = useState('ROUTINE');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function toggle(test: string) {
    setSelected((current) => (current.includes(test) ? current.filter((item) => item !== test) : [...current, test]));
  }

  function addCustom() {
    const value = custom.trim();
    if (!value) return;
    if (!selected.includes(value)) setSelected((current) => [...current, value]);
    setCustom('');
  }

  async function submit() {
    if (!selected.length) {
      setError(ar ? 'اختر فحصًا واحدًا على الأقل.' : 'Select at least one test.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/patients/${organizationPatientId}/labs`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tests: selected, priority, notes: notes.trim() || undefined }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر إنشاء طلب المختبر.' : 'Could not create the lab order.'));
      router.refresh();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء طلب المختبر.' : 'Could not create the lab order.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PortalModal
      title={ar ? 'طلب فحوص مختبر' : 'Order laboratory tests'}
      subtitle={ar ? 'يصل الطلب إلى مختبر المؤسسة مع قائمة الفحوص والأولوية. لا تُنشأ نتيجة تلقائيًا.' : 'The organization laboratory receives the test list and priority. No result is auto-created.'}
      icon={<FlaskConical className="h-4 w-4 text-blue-300" />}
      locale={locale}
      onClose={onClose}
      width="max-w-2xl"
    >
      <div className="space-y-3">
        <div>
          <p className="text-[9px] font-bold text-slate-600">{ar ? 'فحوص شائعة' : 'Common tests'}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {COMMON_TESTS.map((test) => {
              const active = selected.includes(test);
              return (
                <button
                  key={test}
                  type="button"
                  onClick={() => toggle(test)}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[9px] font-bold ring-1',
                    active ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-slate-600 ring-slate-200',
                  )}
                >
                  {test}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addCustom();
              }
            }}
            placeholder={ar ? 'فحص آخر (اكتب ثم أضف)' : 'Other test (type then add)'}
            maxLength={120}
            className={fieldClass}
          />
          <button type="button" onClick={addCustom} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-[9px] font-bold text-blue-700">
            <Plus className="h-3 w-3" /> {ar ? 'إضافة' : 'Add'}
          </button>
        </div>

        {selected.length ? (
          <div className="rounded-xl bg-slate-50 p-2.5">
            <p className="text-[8px] font-bold text-slate-400">{ar ? 'الفحوص المطلوبة' : 'Selected tests'} ({selected.length})</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {selected.map((test) => (
                <span key={test} className="rounded-full bg-white px-2 py-0.5 text-[8px] font-bold text-navy-800 ring-1 ring-slate-200">{test}</span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'الأولوية' : 'Priority'}</span>
            <div className="mt-1"><PrioritySelect value={priority} onChange={setPriority} ar={ar} /></div>
          </label>
          <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'ملاحظات للمختبر (اختياري)' : 'Notes for the laboratory (optional)'}</span>
            <input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} className={`mt-1 ${fieldClass}`} />
          </label>
        </div>

        {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">{ar ? 'إغلاق' : 'Close'}</button>
          <button type="button" onClick={submit} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {ar ? 'إرسال الطلب للمختبر' : 'Send to laboratory'}
          </button>
        </div>
      </div>
    </PortalModal>
  );
}

export function ImagingOrderModal({
  organizationPatientId,
  locale,
  onClose,
}: {
  organizationPatientId: string;
  locale: 'ar' | 'en';
  onClose: () => void;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [modality, setModality] = useState('X-ray');
  const [bodyPart, setBodyPart] = useState('');
  const [priority, setPriority] = useState('ROUTINE');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/patients/${organizationPatientId}/imaging`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ modality, bodyPart: bodyPart.trim() || undefined, priority, notes: notes.trim() || undefined }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر إنشاء طلب الأشعة.' : 'Could not create the imaging order.'));
      router.refresh();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء طلب الأشعة.' : 'Could not create the imaging order.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PortalModal
      title={ar ? 'طلب أشعة' : 'Order imaging'}
      subtitle={ar ? 'يُرسل الطلب لقسم الأشعة مع النوع والمنطقة والأولوية. التقرير يبقى من مسؤولية قسم الأشعة.' : 'The radiology department receives the modality, body part, and priority. Reporting remains the radiology team’s responsibility.'}
      icon={<ScanLine className="h-4 w-4 text-amber-300" />}
      locale={locale}
      onClose={onClose}
      width="max-w-xl"
    >
      <div className="space-y-3">
        <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'نوع التصوير' : 'Modality'}</span>
          <select value={modality} onChange={(event) => setModality(event.target.value)} className={`mt-1 ${fieldClass}`}>
            {MODALITIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'المنطقة التشريحية' : 'Body part'}</span>
          <input value={bodyPart} onChange={(event) => setBodyPart(event.target.value)} maxLength={120} placeholder={ar ? 'مثال: الصدر' : 'e.g. chest'} className={`mt-1 ${fieldClass}`} />
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'الأولوية' : 'Priority'}</span>
            <div className="mt-1"><PrioritySelect value={priority} onChange={setPriority} ar={ar} /></div>
          </label>
          <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'ملاحظات (اختياري)' : 'Notes (optional)'}</span>
            <input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} className={`mt-1 ${fieldClass}`} />
          </label>
        </div>
        <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] leading-5 text-amber-900">
          <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
          {ar ? 'رفع صور DICOM غير مفعّل في هذه النسخة. يُحفظ الطلب والتقرير النصي فقط، ولا تُدّعى قدرة عرض صور طبية غير موجودة.' : 'DICOM image upload is not enabled in this version. Only the order and text report are stored; no nonexistent medical-image viewer is claimed.'}
        </p>
        {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">{ar ? 'إغلاق' : 'Close'}</button>
          <button type="button" onClick={submit} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-[10px] font-bold text-white disabled:opacity-60">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {ar ? 'إرسال الطلب للأشعة' : 'Send to radiology'}
          </button>
        </div>
      </div>
    </PortalModal>
  );
}
