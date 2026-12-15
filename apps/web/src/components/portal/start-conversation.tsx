'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, MessagesSquare } from 'lucide-react';

/**
 * Opens a clinical conversation through the API so the server can enforce the
 * doctor–patient relationship and create the correct participant set. The
 * client never chooses participants directly.
 */
export function StartConversationButton({
  organizationPatientId,
  doctorProfileId,
  locale,
  basePath = '/patient/messages',
  label,
  variant = 'outline',
}: {
  organizationPatientId: string;
  doctorProfileId?: string;
  locale: 'ar' | 'en';
  basePath?: '/doctor/messages' | '/patient/messages';
  label?: string;
  variant?: 'solid' | 'outline';
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/v1/conversations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ organizationPatientId, doctorProfileId }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message || (ar ? 'تعذر بدء المحادثة.' : 'Could not start the conversation.'));
      }
      const conversationId = payload?.data?.conversation?.id;
      if (!conversationId) throw new Error(ar ? 'تعذر بدء المحادثة.' : 'Could not start the conversation.');
      router.push(`${basePath}?c=${conversationId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر بدء المحادثة.' : 'Could not start the conversation.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-end">
      <button
        type="button"
        onClick={start}
        disabled={loading}
        className={
          variant === 'solid'
            ? 'inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-60'
            : 'inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-[9px] font-bold text-blue-700 disabled:opacity-60'
        }
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessagesSquare className="h-3.5 w-3.5" />}
        {label || (ar ? 'مراسلة' : 'Message')}
      </button>
      {error ? <p className="mt-1 max-w-48 text-[9px] leading-4 text-rose-600">{error}</p> : null}
    </div>
  );
}
