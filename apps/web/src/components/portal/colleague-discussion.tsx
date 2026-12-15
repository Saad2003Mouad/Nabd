'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, MessagesSquare, Search, ShieldCheck, Stethoscope, UserRound } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import { PortalModal } from './modal';

type Colleague = {
  userId: string;
  name: string;
  title: string | null;
  isDoctor: boolean;
  specialties: unknown;
  roles: Array<{ key: string; name: string }>;
};

function specialtyText(specialties: unknown): string {
  if (Array.isArray(specialties)) {
    return specialties.filter((item): item is string => typeof item === 'string').join(' · ');
  }
  return '';
}

/**
 * Starts a private internal case discussion with an active colleague in the
 * same organization. The server chooses and authorizes participants; this UI
 * only selects an eligible member returned by the server.
 */
export function ColleagueDiscussionModal({
  organizationPatientId,
  patientName,
  locale,
  onClose,
}: {
  organizationPatientId: string;
  patientName: string;
  locale: 'ar' | 'en';
  onClose: () => void;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState(ar ? `مناقشة حالة ${patientName}` : `Case discussion: ${patientName}`);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch(`/api/v1/doctor/patients/${organizationPatientId}/colleagues`, {
          credentials: 'include',
          cache: 'no-store',
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر تحميل الزملاء.' : 'Could not load colleagues.'));
        if (!active) return;
        setColleagues(payload.data.items ?? []);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحميل الزملاء.' : 'Could not load colleagues.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // The patient file is the only input that should refetch the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationPatientId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return colleagues;
    return colleagues.filter((colleague) =>
      [colleague.name, colleague.title ?? '', ...colleague.roles.map((role) => role.name)]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [colleagues, query]);

  async function submit() {
    if (!selected) {
      setError(ar ? 'اختر زميلًا لمناقشة الحالة.' : 'Choose a colleague to discuss the case.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/v1/conversations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'internal',
          organizationPatientId,
          participantUserId: selected,
          subject: subject.trim() || undefined,
          body: message.trim() || undefined,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر بدء المناقشة.' : 'Could not start the discussion.'));
      const conversationId = payload?.data?.conversation?.id;
      if (!conversationId) throw new Error(ar ? 'تعذر بدء المناقشة.' : 'Could not start the discussion.');
      router.push(`/doctor/messages?c=${conversationId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر بدء المناقشة.' : 'Could not start the discussion.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PortalModal
      title={ar ? 'مناقشة الحالة مع زميل' : 'Discuss the case with a colleague'}
      subtitle={ar ? 'محادثة داخلية خاصة بأعضاء المؤسسة، مرتبطة بملف المريض.' : 'A private internal conversation for organization members, linked to the patient file.'}
      icon={<MessagesSquare className="h-4 w-4 text-cyan-300" />}
      locale={locale}
      onClose={onClose}
      width="max-w-2xl"
    >
      <div className="space-y-3">
        <div className="rounded-xl border border-cyan-100 bg-cyan-50/60 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-900"><UserRound className="h-3.5 w-3.5" />{patientName}</p>
          <p className="mt-1 text-[9px] leading-5 text-cyan-800/80">
            {ar
              ? 'لا يمكن دعوة مريض أو شخص خارج المؤسسة. تُسجل المناقشة في تدقيق المؤسسة، ويُقيّد الوصول بأعضاء المحادثة فقط.'
              : 'Patients and people outside the organization cannot be invited. The discussion is audited and restricted to its members.'}
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={ar ? 'ابحث بالاسم أو الدور…' : 'Search by name or role…'}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-[10px] outline-none focus:border-blue-400 focus:bg-white"
          />
        </div>

        <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-slate-100 p-1.5">
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-[10px] text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{ar ? 'تحميل الزملاء…' : 'Loading colleagues…'}</p>
          ) : filtered.length ? (
            filtered.map((colleague) => {
              const active = selected === colleague.userId;
              return (
                <button
                  key={colleague.userId}
                  type="button"
                  onClick={() => setSelected(colleague.userId)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-start',
                    active ? 'border-cyan-300 bg-cyan-50' : 'border-transparent hover:border-slate-200 hover:bg-slate-50',
                  )}
                >
                  <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', colleague.isDoctor ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500')}>
                    {colleague.isDoctor ? <Stethoscope className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[10px] font-bold text-navy-900">{colleague.name}</span>
                    <span className="block truncate text-[8px] text-slate-500">
                      {[colleague.title, colleague.isDoctor ? (ar ? 'طبيب' : 'Doctor') : colleague.roles[0]?.name, specialtyText(colleague.specialties)]
                        .filter(Boolean)
                        .join(' · ') || (ar ? 'عضو مؤسسة' : 'Organization member')}
                    </span>
                  </span>
                  {active ? <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-600" /> : null}
                </button>
              );
            })
          ) : (
            <p className="py-8 text-center text-[10px] text-slate-400">{ar ? 'لا يوجد زملاء مطابقون.' : 'No matching colleagues.'}</p>
          )}
        </div>

        <label className="block">
          <span className="text-[9px] font-bold text-slate-600">{ar ? 'موضوع المناقشة' : 'Discussion subject'}</span>
          <input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={160} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[10px] outline-none focus:border-blue-400" />
        </label>

        <label className="block">
          <span className="text-[9px] font-bold text-slate-600">{ar ? 'رسالة أولى (اختياري)' : 'Opening message (optional)'}</span>
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} maxLength={4000} placeholder={ar ? 'ما السؤال السريري أو النقطة التي تريد مناقشتها؟' : 'What clinical question or point would you like to discuss?'} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-[10px] leading-6 outline-none focus:border-blue-400" />
        </label>

        {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="flex items-center gap-1 text-[8px] text-slate-400"><ShieldCheck className="h-3 w-3" />{ar ? 'وصول مقيّد ومُدقق' : 'Restricted and audited access'}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="h-9 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-500">{ar ? 'إغلاق' : 'Close'}</button>
            <button type="button" onClick={submit} disabled={busy || !selected} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-cyan-700 px-3 text-[10px] font-bold text-white disabled:opacity-50">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessagesSquare className="h-3.5 w-3.5" />}
              {ar ? 'بدء المناقشة' : 'Start discussion'}
            </button>
          </div>
        </div>
      </div>
    </PortalModal>
  );
}
