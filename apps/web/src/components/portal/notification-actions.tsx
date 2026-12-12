'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCheck, Loader2 } from 'lucide-react';

export function MarkAllReadButton({ locale }: { locale: 'ar' | 'en' }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function markAll() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/notifications/read-all', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحديث الإشعارات.' : 'Could not update notifications.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الإشعارات.' : 'Could not update notifications.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={markAll} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[9px] font-bold text-navy-800 disabled:opacity-60">
        {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCheck className="h-3 w-3" />}
        {ar ? 'تحديد الكل كمقروء' : 'Mark all as read'}
      </button>
      {error ? <p className="mt-1 text-[9px] text-rose-600">{error}</p> : null}
    </div>
  );
}

export function MarkReadButton({ id, locale }: { id: string; locale: 'ar' | 'en' }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [loading, setLoading] = useState(false);

  async function markRead() {
    setLoading(true);
    try {
      await fetch(`/api/v1/notifications/${id}/read`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button type="button" onClick={markRead} disabled={loading} className="inline-flex h-7 items-center rounded-lg bg-blue-50 px-2 text-[8px] font-bold text-blue-700 disabled:opacity-60" aria-label={ar ? 'تحديد كمقروء' : 'Mark as read'}>
      {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : ar ? 'مقروء' : 'Read'}
    </button>
  );
}
