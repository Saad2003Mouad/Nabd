'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCheck,
  Download,
  FileSearch,
  FileText,
  Loader2,
  Paperclip,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';

export type ThreadFile = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export type ThreadMessage = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
  files?: ThreadFile[];
};

type Analysis = {
  answer: string;
  mode: string;
  disclaimer: string;
};

const MAX_FILE_BYTES = 3.5 * 1024 * 1024;
const ANALYZABLE_MIME = new Set([
  'text/plain',
  'text/csv',
  'text/markdown',
  'text/xml',
  'application/json',
  'application/xml',
]);

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Secure patient/clinician thread. Files are uploaded as multipart form data
 * and stored privately; they are downloadable only by conversation members.
 * Assistive text-file analysis is labelled as a draft reading aid and never
 * signed or presented as a diagnosis.
 */
export function MessageThread({
  conversationId,
  locale,
  currentUserId,
  initialMessages,
  canAnalyze = false,
}: {
  conversationId: string;
  locale: 'ar' | 'en';
  currentUserId: string;
  initialMessages: ThreadMessage[];
  canAnalyze?: boolean;
}) {
  const ar = locale === 'ar';
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [analyses, setAnalyses] = useState<Record<string, Analysis>>({});
  const [analysisErrors, setAnalysisErrors] = useState<Record<string, string>>({});
  const [analyzing, setAnalyzing] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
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
            files?: ThreadFile[];
          }) => ({
            id: message.id,
            senderId: message.senderId,
            senderName: message.sender.name,
            body: message.body,
            readAt: message.readAt,
            createdAt: message.createdAt,
            files: message.files ?? [],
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

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    setError('');
    const selected = event.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError(ar ? 'حجم الملف يتجاوز 3.5 ميجابايت.' : 'The file exceeds 3.5 MB.');
      event.target.value = '';
      return;
    }
    setFile(selected);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if ((!text && !file) || sending) return;
    setSending(true);
    sendingRef.current = true;
    setError('');
    try {
      const formData = new FormData();
      if (text) formData.append('body', text);
      if (file) formData.append('file', file);
      const response = await fetch(`/api/v1/conversations/${conversationId}/messages`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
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
          files: payload.data.files ?? [],
        },
      ]);
      setBody('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إرسال الرسالة.' : 'Could not send the message.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function analyze(fileId: string) {
    setAnalyzing(fileId);
    setAnalysisErrors((current) => ({ ...current, [fileId]: '' }));
    try {
      const response = await fetch(`/api/v1/message-attachments/${fileId}/analyze`, {
        method: 'POST',
        credentials: 'include',
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر تحليل الملف.' : 'Could not analyze the file.'));
      setAnalyses((current) => ({
        ...current,
        [fileId]: {
          answer: payload.data.analysis,
          mode: payload.data.mode,
          disclaimer: payload.data.disclaimer,
        },
      }));
    } catch (caught) {
      setAnalysisErrors((current) => ({
        ...current,
        [fileId]: caught instanceof Error ? caught.message : ar ? 'تعذر تحليل الملف.' : 'Could not analyze the file.',
      }));
    } finally {
      setAnalyzing('');
    }
  }

  return (
    <div className="flex min-h-[420px] flex-col">
      <div className="max-h-[440px] flex-1 space-y-2.5 overflow-y-auto pe-1">
        {messages.length ? messages.map((message) => {
          const mine = message.senderId === currentUserId;
          return (
            <div key={message.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[85%] rounded-2xl px-3 py-2', mine ? 'bg-navy-900 text-white' : 'bg-slate-100 text-navy-900')}>
                {!mine ? <p className="mb-1 text-[8px] font-bold text-slate-400">{message.senderName}</p> : null}
                {message.body ? <p className="whitespace-pre-wrap text-[11px] leading-5">{message.body}</p> : null}
                {message.files?.length ? (
                  <div className="mt-1.5 space-y-1.5">
                    {message.files.map((attachment) => {
                      const analyzable = canAnalyze && ANALYZABLE_MIME.has(attachment.mimeType);
                      return (
                        <div key={attachment.id} className={cn('rounded-xl p-2', mine ? 'bg-white/10' : 'bg-white ring-1 ring-slate-200')}>
                          <a
                            href={`/api/v1/message-attachments/${attachment.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className={cn('flex min-w-0 items-center gap-2', mine ? 'text-blue-50' : 'text-navy-800')}
                          >
                            <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg', mine ? 'bg-white/15' : 'bg-blue-50 text-blue-600')}>
                              <FileText className="h-3.5 w-3.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[9px] font-bold">{attachment.fileName}</span>
                              <span className={cn('block text-[8px]', mine ? 'text-blue-200/70' : 'text-slate-400')}>{formatBytes(attachment.sizeBytes)}</span>
                            </span>
                            <Download className={cn('h-3.5 w-3.5 shrink-0', mine ? 'text-blue-200' : 'text-slate-400')} />
                          </a>
                          {analyzable ? (
                            <button
                              type="button"
                              onClick={() => analyze(attachment.id)}
                              disabled={analyzing === attachment.id}
                              className={cn(
                                'mt-1.5 inline-flex h-7 w-full items-center justify-center gap-1 rounded-lg text-[8px] font-bold disabled:opacity-60',
                                mine ? 'bg-white/15 text-white' : 'bg-violet-50 text-violet-700 ring-1 ring-violet-100',
                              )}
                            >
                              {analyzing === attachment.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileSearch className="h-3 w-3" />}
                              {ar ? 'ملخص مساعد للمراجعة' : 'Assistive reading summary'}
                            </button>
                          ) : null}
                          {analysisErrors[attachment.id] ? (
                            <p className={cn('mt-1 text-[8px] leading-4', mine ? 'text-rose-200' : 'text-rose-600')}>{analysisErrors[attachment.id]}</p>
                          ) : null}
                          {analyses[attachment.id] ? (
                            <div className={cn('mt-1.5 rounded-lg p-2', mine ? 'bg-white/10' : 'bg-violet-50/60')}>
                              <p className={cn('flex items-center gap-1 text-[8px] font-bold', mine ? 'text-blue-100' : 'text-violet-800')}>
                                <ShieldAlert className="h-3 w-3" />
                                {ar ? 'مسودة مساعدة — تتطلب مراجعة الطبيب' : 'Assistive draft — clinician review required'}
                              </p>
                              <div className={cn('mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap text-[9px] leading-5', mine ? 'text-blue-50/90' : 'text-slate-700')}>
                                {analyses[attachment.id].answer}
                              </div>
                              <p className={cn('mt-1 text-[7px] leading-4', mine ? 'text-blue-200/60' : 'text-slate-400')}>{analyses[attachment.id].disclaimer}</p>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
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
      {error ? <p role="alert" className="mt-2 text-[9px] text-rose-600">{error}</p> : null}
      {file ? (
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-2.5 py-1.5">
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-blue-600" />
          <span className="min-w-0 flex-1 truncate text-[9px] font-bold text-blue-900">{file.name} · {formatBytes(file.size)}</span>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
            className="rounded-lg p-1 text-blue-700 hover:bg-blue-100"
            aria-label={ar ? 'إزالة الملف' : 'Remove file'}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
      <form onSubmit={send} className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
        <input ref={fileInputRef} type="file" onChange={chooseFile} className="hidden" accept=".pdf,.txt,.csv,.json,.md,.xml,.jpg,.jpeg,.png,.webp,.doc,.docx" />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-blue-300 hover:text-blue-600"
          aria-label={ar ? 'إرفاق ملف' : 'Attach a file'}
          title={ar ? 'إرفاق ملف (حتى 3.5MB)' : 'Attach a file (up to 3.5 MB)'}
        >
          <Paperclip className="h-4 w-4" />
        </button>
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={4000}
          placeholder={ar ? 'اكتب رسالتك…' : 'Write your message…'}
          className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white"
        />
        <button type="submit" disabled={sending || (!body.trim() && !file)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white disabled:opacity-40" aria-label={ar ? 'إرسال' : 'Send'}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
      <p className="mt-1.5 text-[8px] leading-4 text-slate-400">
        {ar
          ? 'المرفقات خاصة بأعضاء المحادثة فقط. تحليل الملفات النصية مساعدة قراءة وليس تشخيصًا، ويحتاج مراجعتك.'
          : 'Attachments are visible only to conversation members. Text-file analysis is a reading aid, not a diagnosis, and requires your review.'}
      </p>
    </div>
  );
}
