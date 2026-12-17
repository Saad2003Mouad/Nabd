'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Pause,
  Play,
  Search,
  Settings2,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export type OrgAffiliationItem = {
  id: string;
  status: string;
  employmentType: string | null;
  requestMessage: string | null;
  decisionNote: string | null;
  createdAt: string;
  doctor: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    verificationStatus: string;
    specialties: string[];
    yearsOfExperience: number;
  };
  branch: { id: string; name: string; city: string | null } | null;
  serviceIds: string[];
};

export type BranchOption = { id: string; name: string; city: string | null };
export type ServiceOption = {
  id: string;
  code: string;
  name: string;
  durationMinutes: number;
  isBookable: boolean;
  isActive: boolean;
};

type DoctorResult = {
  id: string;
  name: string;
  specialties: string[];
  yearsOfExperience: number;
  verificationStatus: string;
};

const STATUS_COPY: Record<string, { ar: string; en: string; tone: string }> = {
  REQUESTED: { ar: 'طلب وارد بانتظار قراركم', en: 'Incoming request awaiting decision', tone: 'bg-amber-50 text-amber-800' },
  INVITED: { ar: 'دعوة مرسلة بانتظار موافقة الطبيب', en: 'Invite sent — awaiting doctor consent', tone: 'bg-blue-50 text-blue-800' },
  PENDING_VERIFICATION: { ar: 'بانتظار استكمال التوثيق', en: 'Pending verification requirements', tone: 'bg-amber-50 text-amber-800' },
  ACTIVE: { ar: 'ارتباط نشط', en: 'Active affiliation', tone: 'bg-emerald-50 text-emerald-700' },
  SUSPENDED: { ar: 'موقوف مؤقتًا', en: 'Suspended', tone: 'bg-rose-50 text-rose-700' },
  REJECTED: { ar: 'مرفوض / منتهي', en: 'Declined', tone: 'bg-slate-100 text-slate-600' },
  ENDED: { ar: 'منتهي', en: 'Ended', tone: 'bg-slate-100 text-slate-600' },
};

export function OrgAffiliations({
  locale,
  items,
  branches,
  services,
  organizationApproved,
  canWrite,
}: {
  locale: Locale;
  items: OrgAffiliationItem[];
  branches: BranchOption[];
  services: ServiceOption[];
  organizationApproved: boolean;
  canWrite: boolean;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DoctorResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorResult | null>(null);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [employmentType, setEmploymentType] = useState('');
  const [message, setMessage] = useState('');
  const [inviteServiceIds, setInviteServiceIds] = useState<string[]>([]);
  const [inviting, setInviting] = useState(false);

  const [editingServicesId, setEditingServicesId] = useState('');
  const [draftServices, setDraftServices] = useState<string[]>([]);
  const [savingServices, setSavingServices] = useState(false);

  const incoming = items.filter((item) => item.status === 'REQUESTED');
  const invited = items.filter((item) => item.status === 'INVITED');
  const pendingVerification = items.filter((item) => item.status === 'PENDING_VERIFICATION');
  const active = items.filter((item) => item.status === 'ACTIVE');
  const suspended = items.filter((item) => item.status === 'SUSPENDED');
  const history = items.filter((item) => ['REJECTED', 'ENDED'].includes(item.status));
  const bookableServices = services.filter((service) => service.isActive && service.isBookable);

  function serviceName(id: string) {
    const service = services.find((item) => item.id === id);
    return service ? service.name : id;
  }

  async function searchDoctors() {
    setSearching(true);
    setSearched(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/org/doctors/search?q=${encodeURIComponent(query.trim())}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر البحث عن الأطباء.' : 'Could not search doctors.'));
      setResults(body.data.items ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر البحث عن الأطباء.' : 'Could not search doctors.');
    } finally {
      setSearching(false);
    }
  }

  async function inviteDoctor() {
    if (!selectedDoctor || !branchId) {
      setError(ar ? 'اختر طبيبًا وفرعًا أولًا.' : 'Choose a doctor and a branch first.');
      return;
    }
    setInviting(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/v1/org/affiliations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          doctorProfileId: selectedDoctor.id,
          branchId,
          ...(employmentType.trim() ? { employmentType: employmentType.trim() } : {}),
          ...(message.trim() ? { message: message.trim() } : {}),
          ...(inviteServiceIds.length ? { serviceIds: inviteServiceIds } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إرسال الدعوة.' : 'Could not send the invitation.'));
      setNotice(ar ? 'أُرسلت الدعوة. لا يصبح الارتباط نشطًا حتى يوافق الطبيب ويُوثَّق ترخيصه.' : 'Invitation sent. The affiliation activates only after the doctor consents and their licence is verified.');
      setSelectedDoctor(null);
      setInviteServiceIds([]);
      setMessage('');
      setEmploymentType('');
      setResults([]);
      setQuery('');
      setSearched(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إرسال الدعوة.' : 'Could not send the invitation.');
    } finally {
      setInviting(false);
    }
  }

  async function act(item: OrgAffiliationItem, action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'REACTIVATE' | 'END') {
    const confirmMessages: Partial<Record<typeof action, { ar: string; en: string }>> = {
      END: {
        ar: 'إنهاء ارتباط الطبيب بهذا الفرع نهائيًا؟',
        en: 'Permanently end this doctor’s affiliation with this branch?',
      },
    };
    const confirmCopy = confirmMessages[action];
    if (confirmCopy && !window.confirm(ar ? confirmCopy.ar : confirmCopy.en)) return;
    setBusyId(item.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/v1/org/affiliations/${item.id}/action`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(notes[item.id]?.trim() ? { note: notes[item.id].trim() } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تنفيذ الإجراء.' : 'Could not complete the action.'));
      if (action === 'APPROVE' && body?.data?.status === 'PENDING_VERIFICATION') {
        setNotice(
          ar
            ? 'تمت موافقة المؤسسة. بقي استكمال توثيق ترخيص الطبيب أو اعتماد المؤسسة/الفرع قبل تفعيل الارتباط.'
            : 'Organization approval recorded. Activation still requires the doctor’s verified licence and approved organization/branch.',
        );
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تنفيذ الإجراء.' : 'Could not complete the action.');
    } finally {
      setBusyId('');
    }
  }

  async function saveServices(id: string) {
    setSavingServices(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/v1/org/affiliations/${id}/services`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ serviceIds: draftServices }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الخدمات المصرح بها.' : 'Could not save authorized services.'));
      setEditingServicesId('');
      setDraftServices([]);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ الخدمات المصرح بها.' : 'Could not save authorized services.');
    } finally {
      setSavingServices(false);
    }
  }

  function renderCard(item: OrgAffiliationItem, mode: 'incoming' | 'invited' | 'pending' | 'active' | 'suspended' | 'history') {
    const copy = STATUS_COPY[item.status] ?? { ar: item.status, en: item.status, tone: 'bg-slate-100 text-slate-600' };
    const busy = busyId === item.id;
    const verified = item.doctor.verificationStatus === 'VERIFIED';
    const editing = editingServicesId === item.id;

    return (
      <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <Stethoscope className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-navy-900">{item.doctor.name}</p>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', verified ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800')}>
                {verified ? (ar ? 'ترخيص موثق' : 'Licence verified') : ar ? 'ترخيص قيد التوثيق' : 'Licence under review'}
              </span>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', copy.tone)}>
                {ar ? copy.ar : copy.en}
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-slate-400" />
                {item.branch ? `${item.branch.name}${item.branch.city ? ` · ${item.branch.city}` : ''}` : ar ? 'بدون فرع محدد' : 'No specific branch'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3 w-3 text-slate-400" />
                {item.doctor.specialties.slice(0, 2).join(' · ') || '—'}
              </span>
              <span>
                {item.doctor.yearsOfExperience} {ar ? 'سنة خبرة' : 'yrs'}
              </span>
              {item.employmentType ? <span>{item.employmentType}</span> : null}
            </p>

            {item.status === 'PENDING_VERIFICATION' ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[9px] leading-5 text-amber-900">
                {ar
                  ? 'اكتملت موافقة الطرفين. يتفعّل الارتباط تلقائيًا بعد توثيق ترخيص الطبيب من المنصة واعتماد المؤسسة والفرع.'
                  : 'Both sides consented. The affiliation activates automatically once the platform verifies the doctor’s licence and the organization/branch are approved.'}
              </p>
            ) : null}

            {item.status === 'ACTIVE' ? (
              <div className="mt-2">
                {editing ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                    <p className="text-[9px] font-bold text-navy-900">
                      {ar ? 'حدد الخدمات التي يستطيع الطبيب تقديمها في هذا الفرع' : 'Select services this doctor may deliver at this branch'}
                    </p>
                    {bookableServices.length ? (
                      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                        {bookableServices.map((service) => {
                          const checked = draftServices.includes(service.id);
                          return (
                            <label key={service.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-semibold text-navy-900">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(event) =>
                                  setDraftServices((current) =>
                                    event.target.checked
                                      ? Array.from(new Set([...current, service.id]))
                                      : current.filter((id) => id !== service.id),
                                  )
                                }
                                className="h-3.5 w-3.5 rounded border-slate-300"
                              />
                              <span className="min-w-0 flex-1 truncate">{service.name}</span>
                              <span className="text-[8px] font-normal text-slate-400">{service.durationMinutes} {ar ? 'د' : 'min'}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 text-[9px] text-amber-800">
                        {ar
                          ? 'لا توجد خدمات نشطة قابلة للحجز. فعّل خدمة واجعلها قابلة للحجز من صفحة الخدمات أولًا.'
                          : 'No active bookable services. Activate a service and mark it bookable on the Services page first.'}
                      </p>
                    )}
                    <div className="mt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingServicesId('');
                          setDraftServices([]);
                        }}
                        className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600"
                      >
                        {ar ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveServices(item.id)}
                        disabled={savingServices}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-50"
                      >
                        {savingServices ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                        {ar ? 'حفظ الخدمات' : 'Save services'}
                      </button>
                    </div>
                  </div>
                ) : item.serviceIds.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {item.serviceIds.map((id) => (
                      <span key={id} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-800">
                        {serviceName(id)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[9px] leading-5 text-amber-900">
                    {ar
                      ? 'لم تُحدد خدمات مصرح بها لهذا الطبيب في هذا الفرع، لذلك لا يظهر للحجز. حدد الخدمات ليظهر في صفحة الطبيب.'
                      : 'No authorized services are set for this doctor at this branch, so they are hidden from booking. Assign services to make them bookable.'}
                  </p>
                )}
              </div>
            ) : null}

            {item.requestMessage ? (
              <p className="mt-2 text-[9px] leading-5 text-slate-400">
                {ar ? (mode === 'invited' ? 'رسالتكم: ' : 'رسالة الطبيب: ') : mode === 'invited' ? 'Your message: ' : 'Doctor message: '}
                {item.requestMessage}
              </p>
            ) : null}
            {item.decisionNote ? (
              <p className="mt-1 text-[9px] leading-5 text-slate-400">
                {ar ? 'ملاحظة: ' : 'Note: '}
                {item.decisionNote}
              </p>
            ) : null}
          </div>
        </div>

        {canWrite && mode !== 'history' ? (
          <div className="mt-3 flex flex-wrap items-end justify-end gap-2 border-t border-slate-100 pt-3">
            {(mode === 'incoming' || mode === 'suspended' || mode === 'pending') ? (
              <input
                value={notes[item.id] ?? ''}
                onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))}
                placeholder={ar ? 'ملاحظة للطبيب (اختياري)' : 'Note to doctor (optional)'}
                className="h-8 min-w-[160px] flex-1 rounded-lg border border-slate-200 px-2.5 text-[10px] outline-none focus:border-blue-400"
              />
            ) : null}

            {mode === 'incoming' ? (
              <>
                <button
                  type="button"
                  onClick={() => void act(item, 'APPROVE')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                  {ar ? 'موافقة على الانضمام' : 'Approve affiliation'}
                </button>
                <button
                  type="button"
                  onClick={() => void act(item, 'REJECT')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                  {ar ? 'رفض' : 'Reject'}
                </button>
              </>
            ) : null}

            {mode === 'active' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingServicesId(item.id);
                    setDraftServices(item.serviceIds);
                    setError('');
                    setNotice('');
                  }}
                  disabled={busy || editing}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-600 disabled:opacity-50"
                >
                  <Settings2 className="h-3 w-3" />
                  {ar ? 'الخدمات المصرح بها' : 'Authorized services'}
                </button>
                <button
                  type="button"
                  onClick={() => void act(item, 'SUSPEND')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[10px] font-bold text-amber-800 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Pause className="h-3 w-3" />}
                  {ar ? 'إيقاف مؤقت' : 'Suspend'}
                </button>
                <button
                  type="button"
                  onClick={() => void act(item, 'END')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                  {ar ? 'إنهاء الارتباط' : 'End affiliation'}
                </button>
              </>
            ) : null}

            {mode === 'pending' ? (
              <>
                <button
                  type="button"
                  onClick={() => void act(item, 'SUSPEND')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[10px] font-bold text-amber-800 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Pause className="h-3 w-3" />}
                  {ar ? 'إيقاف' : 'Suspend'}
                </button>
                <button
                  type="button"
                  onClick={() => void act(item, 'END')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                  {ar ? 'إنهاء' : 'End'}
                </button>
              </>
            ) : null}

            {mode === 'suspended' ? (
              <>
                <button
                  type="button"
                  onClick={() => void act(item, 'REACTIVATE')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                  {ar ? 'إعادة تفعيل' : 'Reactivate'}
                </button>
                <button
                  type="button"
                  onClick={() => void act(item, 'END')}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
                >
                  <X className="h-3 w-3" />
                  {ar ? 'إنهاء الارتباط' : 'End affiliation'}
                </button>
              </>
            ) : null}

            {mode === 'invited' ? (
              <button
                type="button"
                onClick={() => void act(item, 'END')}
                disabled={busy}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                {ar ? 'إلغاء الدعوة' : 'Cancel invitation'}
              </button>
            ) : null}
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <div className="space-y-5">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}
      {notice ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] leading-5 text-emerald-800">{notice}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr] lg:items-start">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
            <UserPlus className="h-3.5 w-3.5 text-blue-600" />
            {ar ? 'دعوة طبيب مسجل على نبض' : 'Invite an existing NABD doctor'}
          </p>
          <p className="mt-1 text-[10px] leading-5 text-slate-500">
            {ar
              ? 'ابحث في ملفات الأطباء المسجلين (بدون بيانات تواصل) واختر الفرع والخدمات المصرح بها. تُرسل الدعوة للطبيب ليوافق عليها بنفسه.'
              : 'Search registered doctor profiles (no contact details), choose a branch and authorized services. The doctor must accept the invitation themselves.'}
          </p>

          {!organizationApproved ? (
            <p className="mt-3 rounded-xl border border-dashed border-amber-200 bg-amber-50 px-3 py-3 text-[10px] leading-5 text-amber-900">
              {ar
                ? 'دعوة الأطباء متاحة بعد اعتماد المؤسسة من منصة نبض.'
                : 'Inviting doctors is available once the NABD platform approves the organization.'}
            </p>
          ) : !canWrite ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-[10px] leading-5 text-slate-500">
              {ar ? 'لا تملك صلاحية إدارة ارتباطات الأطباء.' : 'You do not have permission to manage doctor affiliations.'}
            </p>
          ) : (
            <>
              <div className="mt-3 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void searchDoctors();
                      }
                    }}
                    placeholder={ar ? 'اسم الطبيب أو التخصص' : 'Doctor name or specialty'}
                    className="h-9 w-full rounded-lg border border-slate-200 ps-8 pe-2 text-[10px] outline-none focus:border-blue-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void searchDoctors()}
                  disabled={searching}
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-50"
                >
                  {searching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Search className="h-3 w-3" />}
                  {ar ? 'بحث' : 'Search'}
                </button>
              </div>

              {searched && !searching && results.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-[10px] text-slate-500">
                  {ar ? 'لا أطباء مطابقين (أو أنهم مرتبطون بمؤسستكم بالفعل).' : 'No matching doctors (or they are already linked to your organization).'}
                </p>
              ) : null}

              {results.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {results.map((doctor) => {
                    const selected = selectedDoctor?.id === doctor.id;
                    return (
                      <button
                        key={doctor.id}
                        type="button"
                        onClick={() => setSelectedDoctor(doctor)}
                        className={cn(
                          'w-full rounded-xl border p-2.5 text-start transition',
                          selected ? 'border-blue-400 bg-blue-50/60' : 'border-slate-200 hover:border-blue-300',
                        )}
                      >
                        <p className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-navy-900">
                          {doctor.name}
                          {doctor.verificationStatus === 'VERIFIED' ? (
                            <ShieldCheck className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Clock className="h-3 w-3 text-amber-500" />
                          )}
                        </p>
                        <p className="mt-0.5 text-[8px] text-slate-400">
                          {doctor.specialties.slice(0, 2).join(' · ') || '—'} · {doctor.yearsOfExperience} {ar ? 'سنة' : 'yrs'}
                          {doctor.verificationStatus !== 'VERIFIED' ? (ar ? ' · الترخيص قيد التوثيق' : ' · licence under review') : ''}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {selectedDoctor ? (
                <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                  <p className="text-[10px] font-bold text-navy-900">{selectedDoctor.name}</p>
                  <div className="mt-2 grid gap-2">
                    <label className="grid gap-1 text-[9px] font-bold text-slate-500">
                      {ar ? 'الفرع' : 'Branch'}
                      <select
                        value={branchId}
                        onChange={(event) => setBranchId(event.target.value)}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-navy-900 outline-none focus:border-blue-400"
                      >
                        {branches.map((branch) => (
                          <option key={branch.id} value={branch.id}>
                            {branch.name}{branch.city ? ` · ${branch.city}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 text-[9px] font-bold text-slate-500">
                      {ar ? 'نوع التعاقد (اختياري)' : 'Engagement type (optional)'}
                      <input
                        value={employmentType}
                        onChange={(event) => setEmploymentType(event.target.value)}
                        maxLength={60}
                        placeholder={ar ? 'مثال: استشاري زائر' : 'e.g. Visiting consultant'}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-normal text-navy-900 outline-none focus:border-blue-400"
                      />
                    </label>
                    <label className="grid gap-1 text-[9px] font-bold text-slate-500">
                      {ar ? 'رسالة للطبيب (اختياري)' : 'Message to doctor (optional)'}
                      <textarea
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        rows={2}
                        maxLength={1000}
                        className="resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] font-normal outline-none focus:border-blue-400"
                      />
                    </label>
                    <div>
                      <p className="text-[9px] font-bold text-slate-500">{ar ? 'الخدمات المصرح بها (اختياري)' : 'Authorized services (optional)'}</p>
                      {bookableServices.length ? (
                        <div className="mt-1.5 grid gap-1.5">
                          {bookableServices.slice(0, 8).map((service) => {
                            const checked = inviteServiceIds.includes(service.id);
                            return (
                              <label key={service.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-navy-900">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(event) =>
                                    setInviteServiceIds((current) =>
                                      event.target.checked
                                        ? Array.from(new Set([...current, service.id]))
                                        : current.filter((id) => id !== service.id),
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded border-slate-300"
                                />
                                <span className="min-w-0 flex-1 truncate">{service.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-1 text-[9px] text-slate-500">
                          {ar ? 'لا خدمات قابلة للحجز بعد؛ يمكن إضافتها لاحقًا من صفحة الخدمات.' : 'No bookable services yet; you can add them later on the Services page.'}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDoctor(null)}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600"
                    >
                      {ar ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void inviteDoctor()}
                      disabled={inviting || !branchId}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-50"
                    >
                      {inviting ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserPlus className="h-3 w-3" />}
                      {ar ? 'إرسال الدعوة' : 'Send invitation'}
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[9px] leading-5 text-slate-500">
            <p className="flex items-center gap-1.5 font-bold text-navy-900">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              {ar ? 'شروط تفعيل الارتباط' : 'Affiliation activation rules'}
            </p>
            <ol className="mt-1.5 list-inside list-decimal space-y-1">
              <li>{ar ? 'موافقة الطرفين: الطبيب يقبل الدعوة أو المؤسسة توافق على طلبه.' : 'Mutual consent: the doctor accepts the invitation or the organization approves their request.'}</li>
              <li>{ar ? 'ترخيص الطبيب موثق من منصة نبض بشكل مستقل.' : 'The doctor’s licence is independently verified by NABD.'}</li>
              <li>{ar ? 'المؤسسة معتمدة والفرع نشط.' : 'The organization is approved and the branch is active.'}</li>
              <li>{ar ? 'تحديد الخدمات المصرح بها واعتماد جدول العمل ليظهر الحجز.' : 'Authorized services are assigned and availability is approved for booking.'}</li>
            </ol>
          </div>
        </section>

        <div className="space-y-4">
          {incoming.length > 0 ? (
            <section>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <Stethoscope className="h-3.5 w-3.5 text-amber-600" />
                {ar ? `طلبات انضمام بانتظار قراركم (${incoming.length})` : `Incoming requests awaiting your decision (${incoming.length})`}
              </h2>
              <div className="space-y-2">{incoming.map((item) => renderCard(item, 'incoming'))}</div>
            </section>
          ) : null}

          {invited.length > 0 ? (
            <section>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <Clock className="h-3.5 w-3.5 text-blue-600" />
                {ar ? `دعوات مرسلة (${invited.length})` : `Sent invitations (${invited.length})`}
              </h2>
              <div className="space-y-2">{invited.map((item) => renderCard(item, 'invited'))}</div>
            </section>
          ) : null}

          {pendingVerification.length > 0 ? (
            <section>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                {ar ? `بانتظار استكمال التوثيق (${pendingVerification.length})` : `Pending verification (${pendingVerification.length})`}
              </h2>
              <div className="space-y-2">{pendingVerification.map((item) => renderCard(item, 'pending'))}</div>
            </section>
          ) : null}

          <section>
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <Building2 className="h-3.5 w-3.5 text-blue-600" />
              {ar ? `الأطباء المرتبطون فعليًا (${active.length})` : `Active affiliated doctors (${active.length})`}
            </h2>
            {active.length ? (
              <div className="space-y-2">{active.map((item) => renderCard(item, 'active'))}</div>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-[10px] leading-5 text-slate-500">
                {ar ? 'لا أطباء مرتبطون بشكل نشط بعد. أرسل دعوة أو راجع الطلبات الواردة.' : 'No active affiliated doctors yet. Send an invitation or review incoming requests.'}
              </p>
            )}
          </section>

          {suspended.length > 0 ? (
            <section>
              <h2 className="mb-2 text-xs font-bold text-rose-700">
                {ar ? `ارتباطات موقوفة مؤقتًا (${suspended.length})` : `Suspended affiliations (${suspended.length})`}
              </h2>
              <div className="space-y-2">{suspended.map((item) => renderCard(item, 'suspended'))}</div>
            </section>
          ) : null}

          {history.length > 0 ? (
            <section>
              <h2 className="mb-2 text-xs font-bold text-slate-500">{ar ? 'السجل السابق' : 'History'}</h2>
              <div className="space-y-2 opacity-75">{history.map((item) => renderCard(item, 'history'))}</div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
