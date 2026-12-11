'use client';

import { useState } from 'react';
import Link from 'next/link';
import { PlayCircle, CheckCircle2, Clock, UserX, ListOrdered, Timer, ChevronLeft, ChevronRight, Stethoscope } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { doctorToday, type DoctorQueueItem } from '@/lib/demo-data';

const statusMeta = {
  DONE: { ar: 'مكتمل', en: 'Done', tone: 'bg-emerald-50 text-emerald-700' },
  IN_PROGRESS: { ar: 'جارٍ الآن', en: 'In progress', tone: 'bg-blue-50 text-blue-700' },
  WAITING: { ar: 'بانتظار', en: 'Waiting', tone: 'bg-amber-50 text-amber-700' },
  UPCOMING: { ar: 'قادم', en: 'Upcoming', tone: 'bg-slate-100 text-slate-500' },
} as const;

export function DoctorQueue({ locale }: { locale: Locale }) {
  const [queue, setQueue] = useState<DoctorQueueItem[]>(doctorToday);

  function advance(id: string) {
    setQueue((current) => {
      const targetIndex = current.findIndex((item) => item.id === id);
      return current.map((item, index) => {
        if (index === targetIndex) return { ...item, status: 'IN_PROGRESS' as const };
        if (item.status === 'IN_PROGRESS') return { ...item, status: 'DONE' as const };
        return item;
      });
    });
  }

  function finish(id: string) {
    setQueue((current) => current.map((item) => (item.id === id ? { ...item, status: 'DONE' as const } : item)));
  }

  const current = queue.find((item) => item.status === 'IN_PROGRESS');
  const waiting = queue.filter((item) => item.status === 'WAITING');
  const done = queue.filter((item) => item.status === 'DONE');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'طابور اليوم' : 'Today’s queue'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'السبت · 11 ديسمبر — مركز نبض الطبي، الفرع الرئيسي' : 'Saturday · 11 December — NABD Medical Center, Main branch'}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> {locale === 'ar' ? 'الطابور مباشر' : 'Live queue'}
          </span>
          <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-bold text-navy-800">
            {locale === 'ar' ? 'الفرع الرئيسي' : 'Main branch'} <ChevronLeft className={cn('h-3.5 w-3.5', locale === 'en' && 'rotate-180')} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'الإجمالي' : 'Total', value: queue.length, icon: ListOrdered, tone: 'bg-slate-100 text-slate-600' },
          { label: locale === 'ar' ? 'مكتمل' : 'Done', value: done.length, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'بانتظار' : 'Waiting', value: waiting.length, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'متوسط الانتظار' : 'Avg. wait', value: '14 د', icon: Timer, tone: 'bg-blue-50 text-blue-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      {current && (
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-2.5 py-1 text-[9px] font-bold text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {locale === 'ar' ? 'الآن' : 'Now'}
            </span>
            <span className="text-[10px] text-slate-500">{locale === 'ar' ? 'الغرفة 2' : 'Room 2'}</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-base font-extrabold text-navy-800 ring-1 ring-blue-100">{current.patient.charAt(0)}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-navy-900">{current.patient}</p>
              <p className="text-[10px] text-slate-500">{current.fileNumber} · {current.reason}</p>
            </div>
            <div className="flex gap-2">
              <Link href="/doctor/patients/amal" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 text-[10px] font-bold text-white">
                <Stethoscope className="h-3.5 w-3.5" /> {locale === 'ar' ? 'بدء الفحص' : 'Start visit'}
              </Link>
              <button type="button" onClick={() => finish(current.id)} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[10px] font-bold text-navy-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> {locale === 'ar' ? 'إنهاء' : 'Finish'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'قائمة الانتظار' : 'Queue list'}</h2>
          <div className="flex gap-1 text-[9px] font-bold">
            <span className="rounded-full bg-navy-800 px-2.5 py-1 text-white">{locale === 'ar' ? 'الكل' : 'All'}</span>
            <span className="rounded-full bg-slate-50 px-2.5 py-1 text-slate-500">{locale === 'ar' ? 'حضوري' : 'In person'}</span>
            <span className="rounded-full bg-slate-50 px-2.5 py-1 text-slate-500">{locale === 'ar' ? 'عن بُعد' : 'Video'}</span>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {queue.map((item, index) => (
            <div key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-[10px] font-extrabold text-slate-500">{index + 1}</span>
              <span className="w-12 shrink-0 text-[10px] font-bold text-slate-500">{item.time}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[11px] font-bold text-navy-900">{item.patient}</p>
                  <span className="hidden text-[9px] text-slate-400 sm:inline">{item.fileNumber}</span>
                </div>
                <p className="truncate text-[9px] text-slate-400">{item.reason} · {item.type}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${statusMeta[item.status].tone}`}>{locale === 'ar' ? statusMeta[item.status].ar : statusMeta[item.status].en}</span>
              <div className="flex gap-1.5">
                <Link href="/doctor/patients/amal" className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-navy-800" aria-label="Open chart">
                  <ChevronRight className={cn('h-3.5 w-3.5', locale === 'ar' && 'rotate-180')} />
                </Link>
                {item.status === 'WAITING' && (
                  <button type="button" onClick={() => advance(item.id)} className="inline-flex h-7 items-center gap-1 rounded-lg bg-navy-800 px-2 text-[8px] font-bold text-white">
                    <PlayCircle className="h-3 w-3" /> {locale === 'ar' ? 'استدعاء' : 'Call'}
                  </button>
                )}
                {item.status === 'UPCOMING' && (
                  <button type="button" className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-300" aria-label="No show">
                    <UserX className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
