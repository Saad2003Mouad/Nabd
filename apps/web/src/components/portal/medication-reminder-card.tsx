'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, Clock3, Save, SkipForward } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type Dose = { id: string; scheduledAt: string; status: 'TAKEN' | 'SKIPPED'; recordedAt: string };
type Reminder = { id: string; timesOfDay: string[]; timezone: string; enabled: boolean; doses: Dose[] } | null;

function dayKeyInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const v = (t: string) => parts.find((part) => part.type === t)?.value ?? '01';
  return `${v('year')}-${v('month')}-${v('day')}`;
}
function dateAtLocalTime(dateKey: string, time: string, timeZone: string) {
  const [year, month, day] = dateKey.split('-').map(Number); const [hour, minute] = time.split(':').map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
  const get = (key: string) => Number(parts.find((part) => part.type === key)?.value ?? 0);
  const represented = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return new Date(guess - (represented - guess));
}

export function MedicationReminderCard({ locale, itemId, medicationName, strength, dose, frequency, instructions, organizationName, reminder }: {
  locale: Locale; itemId: string; medicationName: string; strength: string | null; dose: string | null; frequency: string | null; instructions: string | null; organizationName: string; reminder: Reminder;
}) {
  const ar = locale === 'ar'; const router = useRouter();
  const [times, setTimes] = useState(reminder?.timesOfDay.join(', ') ?? '');
  const [enabled, setEnabled] = useState(reminder?.enabled ?? true);
  const [alertPermission, setAlertPermission] = useState<'default' | 'granted' | 'denied'>(() => typeof Notification === 'undefined' ? 'default' : Notification.permission);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const timeZone = reminder?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = dayKeyInZone(new Date(), timeZone);
  const parsedTimes = useMemo(() => [...new Set(times.split(/[،,\s]+/).map((value) => value.trim()).filter((value) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)))].sort(), [times]);
  const todayDoses = (reminder?.doses ?? []).filter((entry) => dayKeyInZone(new Date(entry.scheduledAt), timeZone) === today);

  useEffect(() => {
    if (!reminder?.enabled || typeof Notification === 'undefined' || alertPermission !== 'granted') return;
    const timers: number[] = [];
    const current = new Date();
    for (const time of reminder.timesOfDay) {
      let scheduled = dateAtLocalTime(dayKeyInZone(current, timeZone), time, timeZone);
      if (scheduled.getTime() <= current.getTime()) {
        const nextDay = new Date(current.getTime() + 36 * 60 * 60_000);
        scheduled = dateAtLocalTime(dayKeyInZone(nextDay, timeZone), time, timeZone);
      }
      const delay = scheduled.getTime() - current.getTime();
      if (delay <= 24 * 60 * 60_000) timers.push(window.setTimeout(() => {
        new Notification(ar ? 'تذكير بموعد جرعة دواء' : 'Medication dose reminder', { body: ar ? 'حان الوقت الذي حددته لجرعتك. افتح نبض لتسجيلها.' : 'It is time for a scheduled dose. Open NABD to record it.', tag: `nabd-dose-${itemId}-${time}` });
      }, delay));
    }
    return () => timers.forEach(window.clearTimeout);
  }, [alertPermission, ar, itemId, reminder?.enabled, reminder?.timesOfDay, timeZone]);

  async function saveReminder() {
    if (!parsedTimes.length) { setMessage(ar ? 'أدخل وقتًا واحدًا على الأقل بصيغة 08:30.' : 'Enter at least one time in HH:mm format.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch(`/api/v1/me/medications/${itemId}/reminder`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled, timesOfDay: parsedTimes, timezone: timeZone }) });
      const body = await response.json().catch(() => null); if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر حفظ الجدول.' : 'Could not save schedule.'));
      setMessage(ar ? 'تم حفظ أوقات التذكير.' : 'Reminder times saved.'); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : (ar ? 'تعذر حفظ الجدول.' : 'Could not save schedule.')); }
    finally { setBusy(false); }
  }

  async function recordDose(time: string, status: 'TAKEN' | 'SKIPPED') {
    setBusy(true); setMessage('');
    try {
      const scheduledAt = dateAtLocalTime(today, time, timeZone);
      const response = await fetch(`/api/v1/me/medication-reminders/${reminder!.id}/dose`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scheduledAt: scheduledAt.toISOString(), status }) });
      const body = await response.json().catch(() => null); if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تسجيل الجرعة.' : 'Could not record dose.'));
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : (ar ? 'تعذر تسجيل الجرعة.' : 'Could not record dose.')); }
    finally { setBusy(false); }
  }

  async function enableBrowserAlerts() {
    if (typeof Notification === 'undefined') { setMessage(ar ? 'المتصفح لا يدعم إشعارات النظام.' : 'This browser does not support system notifications.'); return; }
    const permission = await Notification.requestPermission();
    setAlertPermission(permission);
    setMessage(permission === 'granted' ? (ar ? 'سنعرض تنبيهًا على هذا الجهاز عند بقاء بوابة الأدوية مفتوحة.' : 'This device can alert you while the medication page remains open.') : (ar ? 'لم تمنح إذن الإشعارات.' : 'Notification permission was not granted.'));
  }

  return <article className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-[12px] font-bold text-navy-900">{medicationName}{strength ? ` · ${strength}` : ''}</h2><p className="mt-1 break-words text-[10px] text-slate-600">{[dose, frequency].filter(Boolean).join(' · ') || (ar ? 'راجع تفاصيل الجرعة مع طبيبك' : 'Confirm dose details with your clinician')}</p>{instructions ? <p className="mt-1 break-words text-[9px] leading-5 text-slate-500">{instructions}</p> : null}<p className="mt-1 text-[8px] text-slate-400">{organizationName}</p></div><label className="inline-flex min-h-9 items-center gap-2 text-[9px] font-semibold text-slate-600"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} className="h-4 w-4 accent-emerald-700" />{ar ? 'التذكير مفعّل' : 'Reminder enabled'}</label></div>
    <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="grid gap-1 text-[9px] text-slate-500">{ar ? 'أوقات الجرعات اليومية' : 'Daily dose times'}<input value={times} onChange={(event) => setTimes(event.target.value)} placeholder="08:00، 20:00" className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 text-[10px] text-navy-900" /></label><button type="button" disabled={busy} onClick={saveReminder} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-4 text-[9px] font-bold text-white disabled:opacity-50"><Save className="h-3.5 w-3.5" />{ar ? 'حفظ الجدول' : 'Save schedule'}</button></div>
    {reminder?.enabled && reminder.timesOfDay.length ? <div className="mt-4 border-t border-slate-100 pt-3"><p className="mb-2 inline-flex items-center gap-1 text-[9px] font-bold text-slate-600"><Clock3 className="h-3 w-3" />{ar ? `جرعات اليوم · ${today} · ${timeZone}` : `Today’s doses · ${today} · ${timeZone}`}</p><div className="grid gap-2 sm:grid-cols-2">{reminder.timesOfDay.map((time) => {
      const scheduled = dateAtLocalTime(today, time, timeZone); const status = todayDoses.find((entry) => new Date(entry.scheduledAt).getTime() === scheduled.getTime())?.status; const due = scheduled.getTime() <= Date.now() + 5 * 60_000;
      return <div key={time} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"><span className="inline-flex items-center gap-2 text-[10px] font-bold text-navy-900" dir="ltr">{time}<span className="text-[8px] font-normal text-slate-500">{status ? (status === 'TAKEN' ? (ar ? 'تم تسجيلها' : 'Taken') : (ar ? 'تم تخطيها' : 'Skipped')) : due ? (ar ? 'حان وقتها' : 'Due') : (ar ? 'قادمة' : 'Upcoming')}</span></span>{due && !status && reminder ? <span className="flex gap-1"><button type="button" disabled={busy} onClick={() => recordDose(time, 'TAKEN')} aria-label={ar ? `تسجيل جرعة ${time} كمأخوذة` : `Mark ${time} dose taken`} className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-emerald-700 px-2.5 text-[8px] font-bold text-white disabled:opacity-50"><Check className="h-3 w-3" />{ar ? 'تم' : 'Taken'}</button><button type="button" disabled={busy} onClick={() => recordDose(time, 'SKIPPED')} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[8px] font-bold text-slate-600 disabled:opacity-50"><SkipForward className="h-3 w-3" />{ar ? 'تخطي' : 'Skip'}</button></span> : null}</div>;
    })}</div></div> : null}
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2"><p className="flex min-w-0 flex-1 items-start gap-1.5 text-[8px] leading-4 text-amber-900"><Bell className="mt-0.5 h-3 w-3 shrink-0" />{ar ? 'تنبيهات الجهاز تعمل أثناء بقاء هذه الصفحة مفتوحة. التنبيه عند إغلاق الموقع يحتاج خدمة دفع خلفية.' : 'Device alerts work while this page remains open. Alerts after closing the site require a background push service.'}</p><button type="button" onClick={enableBrowserAlerts} className="min-h-8 rounded-lg border border-amber-300 bg-white px-2.5 text-[8px] font-bold text-amber-900">{ar ? 'تفعيل تنبيهات هذا الجهاز' : 'Enable device alerts'}</button></div>
    {busy ? <p className="sr-only" role="status">{ar ? 'جارٍ الحفظ' : 'Saving'}</p> : null}{message ? <p role="status" className="mt-2 text-[9px] text-slate-600">{message}</p> : null}
  </article>;
}
