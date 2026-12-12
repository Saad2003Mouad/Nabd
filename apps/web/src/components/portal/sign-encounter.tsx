'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';

export function SignEncounterButton({ encounterId, locale }: { encounterId: string; locale: 'ar' | 'en' }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function sign() {
    if (!window.confirm(ar ? 'توقيع الزيارة يجعلها جزءًا من السجل الدائم. متابعة؟' : 'Signing makes this encounter part of the permanent record. Continue?')) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/encounters/${encounterId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'SIGN' }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر توقيع الزيارة.' : 'Could not sign the encounter.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر توقيع الزيارة.' : 'Could not sign the encounter.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-end">
      <button type="button" onClick={sign} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[9px] font-bold text-white disabled:opacity-60">
        {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
        {ar ? 'توقيع الزيارة' : 'Sign encounter'}
      </button>
      {error ? <p className="mt-1 text-[9px] text-rose-600">{error}</p> : null}
    </div>
  );
}
