'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCheck, Loader2, Send } from 'lucide-react';
import { cn } from '@nabd/ui-web';

export type ThreadMessage = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
};

export function MessageThread({
  conversationId,
  locale,
  currentUserId,
  initialMessages,
}: {
  conversationId: string;
  locale: 'ar' | 'en';
  currentUserId: string;
  initialMessages: ThreadMessage[];
}) {
  const ar = locale === 'ar';
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages, conversationId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  useEffect(() => {
    let active = true;

    async function sync() {
      if (!active || sendingRef.current || document.visibilityState === 'hidden') return;
      try {
        const response = await fetch(`/api/v1/conversations/${conversationId}`, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!response.ok) return;
        const payload = await response.json().catch(() => null);
        const rows = payload?.data?.conversation?.messages;
        if (!active || !Array.isArray(rows)) return;
        setMessages(
          rows.map((message: {
            id: string;
            senderId: string;
            body: string;
            readAt: string | null;
            createdAt: string;
            sender: { name: string };
          }) => ({
            id: message.id,
            senderId: message.senderId,
            senderName: message.sender.name,
            body: message.body,
            readAt: message.readAt,
            createdAt: message.createdAt,
          })),
        );
        await fetch(`/api/v1/conversations/${conversationId}/read`, {
          method: 'POST',
          credentials: 'include',
        });
      } catch {
        // A transient polling failure must not replace the thread or sign the user out.
      }
    }

    void sync();
    const timer = window.setInterval(() => void sync(), 8_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [conversationId]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    sendingRef.current = true;
    setError('');
    try {
      const response = await fetch(`/api/v1/conversations/${conversationId}/messages`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر إرسال الرسالة.' : 'Could not send the message.'));
      setMessages((current) => [
        ...current,
        {
          id: payload.data.id,
          senderId: payload.data.senderId,
          senderName: payload.data.sender.name,
          body: payload.data.body,
          readAt: payload.data.readAt ?? null,
          createdAt: payload.data.createdAt,
        },
      ]);
      setBody('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إرسال الرسالة.' : 'Could not send the message.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-[420px] flex-col">
      <div className="max-h-[440px] flex-1 space-y-2.5 overflow-y-auto pe-1">
        {messages.length ? messages.map((message) => {
          const mine = message.senderId === currentUserId;
          return (
            <div key={message.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[80%] rounded-2xl px-3 py-2', mine ? 'bg-navy-900 text-white' : 'bg-slate-100 text-navy-900')}>
                {!mine ? <p className="mb-1 text-[8px] font-bold text-slate-400">{message.senderName}</p> : null}
                <p className="whitespace-pre-wrap text-[11px] leading-5">{message.body}</p>
                <p className={cn('mt-1 flex items-center justify-end gap-1 text-[8px]', mine ? 'text-blue-200/60' : 'text-slate-400')}>
                  {new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-US', { hour: '2-digit', minute: '2-digit', numberingSystem: 'latn' }).format(new Date(message.createdAt))}
                  {mine && message.readAt ? (
                    <span className="inline-flex items-center gap-0.5 font-semibold">
                      <CheckCheck className="h-2.5 w-2.5" /> {ar ? 'تمت القراءة' : 'Read'}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
          );
        }) : (
          <p className="py-10 text-center text-[10px] text-slate-400">{ar ? 'لا توجد رسائل بعد. ابدأ المحادثة.' : 'No messages yet. Start the conversation.'}</p>
        )}
        <div ref={endRef} />
      </div>
      {error ? <p className="mt-2 text-[9px] text-rose-600">{error}</p> : null}
      <form onSubmit={send} className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={4000}
          placeholder={ar ? 'اكتب رسالتك…' : 'Write your message…'}
          className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white"
        />
        <button type="submit" disabled={sending || !body.trim()} className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white disabled:opacity-40" aria-label={ar ? 'إرسال' : 'Send'}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
