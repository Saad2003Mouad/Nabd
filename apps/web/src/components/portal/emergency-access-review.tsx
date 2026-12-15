'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';

export function EmergencyAccessReview({
  accessId,
  locale,
}: {
  accessId: string;
  locale: 'ar' | 'en';
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/emergency/access/${accessId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reviewNote: note.trim() || undefined }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message || (ar ? 'تعذر تسجيل المراجعة.' : 'Could not record the review.'));
      }
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تسجيل المراجعة.' : 'Could not record the review.');
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-[9px] font-bold text-blue-700"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {ar ? 'مراجعة' : 'Review'}
      </button>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-xl border border-blue-200 bg-blue-50/60 p-3">
      <p className="text-[9px] font-bold text-blue-900">{ar ? 'ملاحظة المراجعة (اختياري)' : 'Review note (optional)'}</p>
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={2}
        maxLength={1000}
        placeholder={ar ? 'مثال: السبب مناسب وتم التحقق من الحاجة السريرية.' : 'Example: Reason appropriate; clinical need confirmed.'}
        className="mt-1.5 w-full rounded-lg border border-blue-200 bg-white p-2 text-[10px] leading-5 outline-none focus:border-blue-400"
      />
      {error ? <p className="mt-1 text-[9px] font-semibold text-rose-600">{error}</p> : null}
      <div className="mt-2 flex items-center justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-500">{ar ? 'إلغاء' : 'Cancel'}</button>
        <button type="button" onClick={submit} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[9px] font-bold text-white disabled:opacity-60">
          {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
          {ar ? 'تأكيد المراجعة' : 'Confirm review'}
        </button>
      </div>
    </div>
  );
}
