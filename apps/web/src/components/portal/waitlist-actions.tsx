'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, X } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export function CancelWaitlistButton({ id, locale }: { id: string; locale: Locale }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const ar = locale === 'ar';
  async function cancel() {
    if (!window.confirm(ar ? 'إلغاء طلب الانتظار؟' : 'Cancel this waitlist request?')) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/appointments/waitlist/${id}`, { method: 'DELETE', credentials: 'include' });
      if (!response.ok) throw new Error(ar ? 'تعذر إلغاء الطلب.' : 'Could not cancel request.');
      router.refresh();
    } catch (error) { window.alert(error instanceof Error ? error.message : (ar ? 'تعذر إلغاء الطلب.' : 'Could not cancel request.')); }
    finally { setBusy(false); }
  }
  return <button type="button" disabled={busy} onClick={cancel} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-[9px] font-bold text-rose-700 disabled:opacity-50">{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}{ar ? 'إلغاء الطلب' : 'Cancel request'}</button>;
}
