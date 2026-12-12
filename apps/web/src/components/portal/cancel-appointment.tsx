'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, XCircle } from 'lucide-react';

export function CancelAppointmentButton({
  appointmentId,
  locale,
}: {
  appointmentId: string;
  locale: 'ar' | 'en';
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function cancel() {
    const reason = window.prompt(ar ? 'سبب الإلغاء (اختياري):' : 'Cancellation reason (optional):') ?? '';
    if (!window.confirm(ar ? 'هل تريد إلغاء هذا الموعد؟' : 'Cancel this appointment?')) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/appointments/${appointmentId}/cancel`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إلغاء الموعد.' : 'Could not cancel the appointment.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إلغاء الموعد.' : 'Could not cancel the appointment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-end">
      <button
        type="button"
        onClick={cancel}
        disabled={loading}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[9px] font-bold text-rose-700 disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
        {ar ? 'إلغاء الموعد' : 'Cancel'}
      </button>
      {error ? <p className="mt-1 text-[9px] text-rose-600">{error}</p> : null}
    </div>
  );
}
