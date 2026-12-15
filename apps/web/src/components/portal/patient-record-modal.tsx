'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  Loader2,
  Pencil,
  Pill,
  Plus,
  Trash2,
  UserRound,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import { PortalModal } from './modal';

type AllergyRow = { id: string; substance: string; reaction: string | null; severity: string | null };
type ConditionRow = { id: string; name: string; code: string | null; status: string; onsetDate: string | null };
type MedicationRow = {
  id: string;
  name: string;
  dose: string | null;
  frequency: string | null;
  route: string | null;
  startDate: string | null;
  isActive: boolean;
};

export type PatientRecordData = {
  bloodType: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  city: string | null;
  address: string | null;
  notes: string | null;
};

type Tab = 'profile' | 'allergies' | 'conditions' | 'medications';

const fieldClass =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] outline-none focus:border-blue-400';

const ROUTES = ['oral', 'iv', 'im', 'sc', 'topical', 'inhaled', 'rectal', 'other'] as const;

export function PatientRecordModal({
  organizationPatientId,
  locale,
  patient,
  allergies,
  conditions,
  medications,
  initialTab = 'profile',
  onClose,
}: {
  organizationPatientId: string;
  locale: 'ar' | 'en';
  patient: PatientRecordData;
  allergies: AllergyRow[];
  conditions: ConditionRow[];
  medications: MedicationRow[];
  initialTab?: Tab;
  onClose: () => void;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profile, setProfile] = useState({
    bloodType: patient.bloodType ?? '',
    emergencyName: patient.emergencyName ?? '',
    emergencyPhone: patient.emergencyPhone ?? '',
    city: patient.city ?? '',
    address: patient.address ?? '',
    notes: patient.notes ?? '',
  });

  const [allergyForm, setAllergyForm] = useState({ substance: '', reaction: '', severity: 'moderate' });
  const [conditionForm, setConditionForm] = useState({ name: '', code: '', status: 'ACTIVE', onsetDate: '' });
  const [medicationForm, setMedicationForm] = useState({
    name: '',
    dose: '',
    frequency: '',
    route: 'oral',
    startDate: '',
    isActive: true,
  });
  const [editing, setEditing] = useState<{ kind: Tab; id: string } | null>(null);

  function resetMessages() {
    setError('');
    setSuccess('');
  }

  async function call(url: string, method: 'POST' | 'PATCH' | 'DELETE', body: unknown) {
    const response = await fetch(url, {
      method,
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(payload?.error?.message || (ar ? 'تعذر حفظ التغيير.' : 'Could not save the change.'));
    }
    return payload;
  }

  async function saveProfile() {
    setBusy('profile');
    resetMessages();
    try {
      await call(`/api/v1/doctor/patients/${organizationPatientId}/profile`, 'PATCH', profile);
      setSuccess(ar ? 'حُدثت بيانات الملف.' : 'File details updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحفظ.' : 'Could not save.');
    } finally {
      setBusy('');
    }
  }

  async function saveAllergy() {
    setBusy('allergy');
    resetMessages();
    try {
      const editingRow = editing?.kind === 'allergies' ? editing.id : undefined;
      await call(`/api/v1/doctor/patients/${organizationPatientId}/clinical-records`, editingRow ? 'PATCH' : 'POST', {
        kind: 'allergy',
        ...(editingRow ? { recordId: editingRow } : {}),
        substance: allergyForm.substance,
        reaction: allergyForm.reaction || undefined,
        severity: allergyForm.severity,
      });
      setAllergyForm({ substance: '', reaction: '', severity: 'moderate' });
      setEditing(null);
      setSuccess(editingRow ? (ar ? 'حُدثت الحساسية.' : 'Allergy updated.') : ar ? 'أُضيفت الحساسية.' : 'Allergy added.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحفظ.' : 'Could not save.');
    } finally {
      setBusy('');
    }
  }

  async function saveCondition() {
    setBusy('condition');
    resetMessages();
    try {
      const editingRow = editing?.kind === 'conditions' ? editing.id : undefined;
      await call(`/api/v1/doctor/patients/${organizationPatientId}/clinical-records`, editingRow ? 'PATCH' : 'POST', {
        kind: 'condition',
        ...(editingRow ? { recordId: editingRow } : {}),
        name: conditionForm.name,
        code: conditionForm.code || undefined,
        status: conditionForm.status,
        onsetDate: conditionForm.onsetDate || undefined,
      });
      setConditionForm({ name: '', code: '', status: 'ACTIVE', onsetDate: '' });
      setEditing(null);
      setSuccess(editingRow ? (ar ? 'حُدثت الحالة.' : 'Condition updated.') : ar ? 'أُضيفت الحالة.' : 'Condition added.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحفظ.' : 'Could not save.');
    } finally {
      setBusy('');
    }
  }

  async function saveMedication() {
    setBusy('medication');
    resetMessages();
    try {
      const editingRow = editing?.kind === 'medications' ? editing.id : undefined;
      await call(`/api/v1/doctor/patients/${organizationPatientId}/clinical-records`, editingRow ? 'PATCH' : 'POST', {
        kind: 'medication',
        ...(editingRow ? { recordId: editingRow } : {}),
        name: medicationForm.name,
        dose: medicationForm.dose || undefined,
        frequency: medicationForm.frequency || undefined,
        route: medicationForm.route || undefined,
        startDate: medicationForm.startDate || undefined,
        isActive: medicationForm.isActive,
      });
      setMedicationForm({ name: '', dose: '', frequency: '', route: 'oral', startDate: '', isActive: true });
      setEditing(null);
      setSuccess(editingRow ? (ar ? 'حُدث الدواء.' : 'Medicine updated.') : ar ? 'أُضيف الدواء.' : 'Medicine added.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحفظ.' : 'Could not save.');
    } finally {
      setBusy('');
    }
  }

  async function remove(kind: 'allergy' | 'condition' | 'medication', recordId: string) {
    if (!window.confirm(ar ? 'سيُحذف السجل نهائيًا. هل أنت متأكد؟' : 'This record will be permanently deleted. Continue?')) return;
    setBusy(`delete:${recordId}`);
    resetMessages();
    try {
      await call(`/api/v1/doctor/patients/${organizationPatientId}/clinical-records`, 'DELETE', { kind, recordId });
      setEditing(null);
      setSuccess(ar ? 'حُذف السجل.' : 'Record deleted.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر الحذف.' : 'Could not delete.');
    } finally {
      setBusy('');
    }
  }

  const tabs: Array<{ key: Tab; label: string; icon: typeof UserRound; count?: number }> = [
    { key: 'profile', label: ar ? 'بيانات الملف' : 'File details', icon: UserRound },
    { key: 'allergies', label: ar ? 'الحساسية' : 'Allergies', icon: AlertTriangle, count: allergies.length },
    { key: 'conditions', label: ar ? 'الحالات' : 'Conditions', icon: HeartPulse, count: conditions.length },
    { key: 'medications', label: ar ? 'الأدوية' : 'Medicines', icon: Pill, count: medications.length },
  ];

  return (
    <PortalModal
      title={ar ? 'تعديل بيانات المريض' : 'Edit patient record'}
      subtitle={ar ? 'كل تعديل يُسجل في تدقيق المؤسسة باسمك.' : 'Every change is written to the organization audit log under your name.'}
      icon={<UserRound className="h-4 w-4 text-blue-300" />}
      locale={locale}
      onClose={onClose}
      width="max-w-3xl"
    >
      <div className="mb-3 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key);
              setEditing(null);
              resetMessages();
            }}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[9px] font-bold',
              tab === item.key ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500',
            )}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
            {typeof item.count === 'number' ? <span className="rounded-full bg-slate-100 px-1.5 text-[8px]">{item.count}</span> : null}
          </button>
        ))}
      </div>

      {error ? <p role="alert" className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}
      {success ? <p role="status" className="mb-2 flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />{success}</p> : null}

      {tab === 'profile' ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'فصيلة الدم' : 'Blood type'}</span>
              <select value={profile.bloodType} onChange={(event) => setProfile({ ...profile, bloodType: event.target.value })} className={`mt-1 ${fieldClass}`}>
                <option value="">{ar ? 'غير محددة' : 'Not recorded'}</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'رقم هاتف الطوارئ' : 'Emergency phone'}</span>
              <input dir="ltr" value={profile.emergencyPhone} onChange={(event) => setProfile({ ...profile, emergencyPhone: event.target.value })} maxLength={30} className={`mt-1 ${fieldClass}`} />
            </label>
            <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'اسم جهة الاتصال في الطوارئ' : 'Emergency contact name'}</span>
              <input value={profile.emergencyName} onChange={(event) => setProfile({ ...profile, emergencyName: event.target.value })} maxLength={160} className={`mt-1 ${fieldClass}`} />
            </label>
            <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'المدينة' : 'City'}</span>
              <input value={profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value })} maxLength={120} className={`mt-1 ${fieldClass}`} />
            </label>
          </div>
          <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'العنوان' : 'Address'}</span>
            <input value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} maxLength={300} className={`mt-1 ${fieldClass}`} />
          </label>
          <label className="block"><span className="text-[9px] font-bold text-slate-600">{ar ? 'ملاحظات إدارية للملف (تظهر للفريق المعالج)' : 'Administrative file notes (visible to the care team)'}</span>
            <textarea value={profile.notes} onChange={(event) => setProfile({ ...profile, notes: event.target.value })} rows={3} maxLength={2000} className={`mt-1 ${fieldClass}`} />
          </label>
          <div className="flex justify-end">
            <button type="button" onClick={saveProfile} disabled={busy === 'profile'} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-60">
              {busy === 'profile' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {ar ? 'حفظ بيانات الملف' : 'Save file details'}
            </button>
          </div>
        </div>
      ) : null}

      {tab === 'allergies' ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
            <p className="text-[9px] font-bold text-rose-900">{editing?.kind === 'allergies' ? (ar ? 'تعديل حساسية' : 'Edit allergy') : (ar ? 'إضافة حساسية' : 'Add allergy')}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <input value={allergyForm.substance} onChange={(event) => setAllergyForm({ ...allergyForm, substance: event.target.value })} placeholder={ar ? 'المادة (مثال: بنسلين)' : 'Substance (e.g. penicillin)'} className={fieldClass} />
              <input value={allergyForm.reaction} onChange={(event) => setAllergyForm({ ...allergyForm, reaction: event.target.value })} placeholder={ar ? 'التفاعل' : 'Reaction'} className={fieldClass} />
              <select value={allergyForm.severity} onChange={(event) => setAllergyForm({ ...allergyForm, severity: event.target.value })} className={fieldClass}>
                <option value="mild">{ar ? 'خفيفة' : 'Mild'}</option>
                <option value="moderate">{ar ? 'متوسطة' : 'Moderate'}</option>
                <option value="severe">{ar ? 'شديدة' : 'Severe'}</option>
                <option value="life-threatening">{ar ? 'مهددة للحياة' : 'Life-threatening'}</option>
              </select>
            </div>
            <div className="mt-2 flex justify-end gap-2">
              {editing?.kind === 'allergies' ? <button type="button" onClick={() => { setEditing(null); setAllergyForm({ substance: '', reaction: '', severity: 'moderate' }); }} className="h-8 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-500">{ar ? 'إلغاء' : 'Cancel'}</button> : null}
              <button type="button" onClick={saveAllergy} disabled={busy === 'allergy' || allergyForm.substance.trim().length < 2} className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-3 text-[9px] font-bold text-white disabled:opacity-50">
                {busy === 'allergy' ? <Loader2 className="h-3 w-3 animate-spin" /> : editing?.kind === 'allergies' ? <CheckCircle2 className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {editing?.kind === 'allergies' ? (ar ? 'حفظ' : 'Save') : (ar ? 'إضافة' : 'Add')}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {allergies.length ? allergies.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5">
                <div><p className="text-[10px] font-bold text-navy-900">{row.substance}</p><p className="text-[9px] text-slate-500">{row.reaction || '—'} · {row.severity || '—'}</p></div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => { setEditing({ kind: 'allergies', id: row.id }); setAllergyForm({ substance: row.substance, reaction: row.reaction ?? '', severity: row.severity ?? 'moderate' }); }} className="rounded-lg border border-slate-200 p-1.5 text-slate-500"><Pencil className="h-3 w-3" /></button>
                  <button type="button" disabled={busy === `delete:${row.id}`} onClick={() => remove('allergy', row.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 disabled:opacity-50"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            )) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا حساسيات مسجلة.' : 'No allergies recorded.'}</p>}
          </div>
        </div>
      ) : null}

      {tab === 'conditions' ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-3">
            <p className="text-[9px] font-bold text-amber-900">{editing?.kind === 'conditions' ? (ar ? 'تعديل حالة' : 'Edit condition') : (ar ? 'إضافة حالة' : 'Add condition')}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input value={conditionForm.name} onChange={(event) => setConditionForm({ ...conditionForm, name: event.target.value })} placeholder={ar ? 'اسم الحالة' : 'Condition name'} className={fieldClass} />
              <input value={conditionForm.code} onChange={(event) => setConditionForm({ ...conditionForm, code: event.target.value })} placeholder={ar ? 'الرمز (اختياري)' : 'Code (optional)'} className={fieldClass} />
              <select value={conditionForm.status} onChange={(event) => setConditionForm({ ...conditionForm, status: event.target.value })} className={fieldClass}>
                <option value="ACTIVE">{ar ? 'نشطة' : 'Active'}</option>
                <option value="RESOLVED">{ar ? 'تحسنت' : 'Resolved'}</option>
              </select>
              <input type="date" value={conditionForm.onsetDate} onChange={(event) => setConditionForm({ ...conditionForm, onsetDate: event.target.value })} className={fieldClass} />
            </div>
            <div className="mt-2 flex justify-end gap-2">
              {editing?.kind === 'conditions' ? <button type="button" onClick={() => { setEditing(null); setConditionForm({ name: '', code: '', status: 'ACTIVE', onsetDate: '' }); }} className="h-8 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-500">{ar ? 'إلغاء' : 'Cancel'}</button> : null}
              <button type="button" onClick={saveCondition} disabled={busy === 'condition' || conditionForm.name.trim().length < 2} className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-600 px-3 text-[9px] font-bold text-white disabled:opacity-50">
                {busy === 'condition' ? <Loader2 className="h-3 w-3 animate-spin" /> : editing?.kind === 'conditions' ? <CheckCircle2 className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {editing?.kind === 'conditions' ? (ar ? 'حفظ' : 'Save') : (ar ? 'إضافة' : 'Add')}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {conditions.length ? conditions.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5">
                <div><p className="text-[10px] font-bold text-navy-900">{row.name}</p><p className="text-[9px] text-slate-500">{row.code || '—'} · {row.status} · {row.onsetDate?.slice(0, 10) || '—'}</p></div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => { setEditing({ kind: 'conditions', id: row.id }); setConditionForm({ name: row.name, code: row.code ?? '', status: row.status, onsetDate: row.onsetDate?.slice(0, 10) ?? '' }); }} className="rounded-lg border border-slate-200 p-1.5 text-slate-500"><Pencil className="h-3 w-3" /></button>
                  <button type="button" disabled={busy === `delete:${row.id}`} onClick={() => remove('condition', row.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 disabled:opacity-50"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            )) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا حالات مسجلة.' : 'No conditions recorded.'}</p>}
          </div>
        </div>
      ) : null}

      {tab === 'medications' ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-3">
            <p className="text-[9px] font-bold text-violet-900">{editing?.kind === 'medications' ? (ar ? 'تعديل دواء' : 'Edit medicine') : (ar ? 'إضافة دواء' : 'Add medicine')}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input value={medicationForm.name} onChange={(event) => setMedicationForm({ ...medicationForm, name: event.target.value })} placeholder={ar ? 'اسم الدواء' : 'Medicine name'} className={fieldClass} />
              <input value={medicationForm.dose} onChange={(event) => setMedicationForm({ ...medicationForm, dose: event.target.value })} placeholder={ar ? 'الجرعة (مثال: 500mg)' : 'Dose (e.g. 500mg)'} className={fieldClass} />
              <input value={medicationForm.frequency} onChange={(event) => setMedicationForm({ ...medicationForm, frequency: event.target.value })} placeholder={ar ? 'التكرار (مثال: مرتين يوميًا)' : 'Frequency (e.g. twice daily)'} className={fieldClass} />
              <select value={medicationForm.route} onChange={(event) => setMedicationForm({ ...medicationForm, route: event.target.value })} className={fieldClass}>
                {ROUTES.map((route) => <option key={route} value={route}>{route}</option>)}
              </select>
              <input type="date" value={medicationForm.startDate} onChange={(event) => setMedicationForm({ ...medicationForm, startDate: event.target.value })} className={fieldClass} />
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] text-slate-600">
                <input type="checkbox" checked={medicationForm.isActive} onChange={(event) => setMedicationForm({ ...medicationForm, isActive: event.target.checked })} />
                {ar ? 'دواء نشط' : 'Active medicine'}
              </label>
            </div>
            <div className="mt-2 flex justify-end gap-2">
              {editing?.kind === 'medications' ? <button type="button" onClick={() => { setEditing(null); setMedicationForm({ name: '', dose: '', frequency: '', route: 'oral', startDate: '', isActive: true }); }} className="h-8 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-500">{ar ? 'إلغاء' : 'Cancel'}</button> : null}
              <button type="button" onClick={saveMedication} disabled={busy === 'medication' || medicationForm.name.trim().length < 2} className="inline-flex h-8 items-center gap-1 rounded-lg bg-violet-600 px-3 text-[9px] font-bold text-white disabled:opacity-50">
                {busy === 'medication' ? <Loader2 className="h-3 w-3 animate-spin" /> : editing?.kind === 'medications' ? <CheckCircle2 className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {editing?.kind === 'medications' ? (ar ? 'حفظ' : 'Save') : (ar ? 'إضافة' : 'Add')}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {medications.length ? medications.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5">
                <div><p className="text-[10px] font-bold text-navy-900">{row.name} {row.dose ? `· ${row.dose}` : ''}</p><p className="text-[9px] text-slate-500">{row.frequency || '—'} · {row.route || '—'} · {row.isActive ? (ar ? 'نشط' : 'Active') : (ar ? 'متوقف' : 'Stopped')}</p></div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => { setEditing({ kind: 'medications', id: row.id }); setMedicationForm({ name: row.name, dose: row.dose ?? '', frequency: row.frequency ?? '', route: row.route ?? 'oral', startDate: row.startDate?.slice(0, 10) ?? '', isActive: row.isActive }); }} className="rounded-lg border border-slate-200 p-1.5 text-slate-500"><Pencil className="h-3 w-3" /></button>
                  <button type="button" disabled={busy === `delete:${row.id}`} onClick={() => remove('medication', row.id)} className="rounded-lg border border-rose-200 p-1.5 text-rose-600 disabled:opacity-50"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            )) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا أدوية مسجلة.' : 'No medicines recorded.'}</p>}
          </div>
        </div>
      ) : null}
    </PortalModal>
  );
}
