import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileHeart,
  FlaskConical,
  ListOrdered,
  MapPin,
  ScanLine,
  Stethoscope,
  Users,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, formatTimeInZone, zonedDateKey } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

export default async function DoctorDashboard() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, doctorProfileId } = await requireDoctor('/doctor');
  const now = new Date();
  const horizon = new Date(now.getTime() + 14 * 24 * 60 * 60_000);

  const [appointments, encounters, pendingLabs, pendingImaging, unread, prescriptions] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        doctorProfileId,
        startAt: { gte: new Date(now.getTime() - 12 * 60 * 60_000), lte: horizon },
        status: { notIn: ['CANCELLED', 'NO_SHOW', 'RESCHEDULED'] },
      },
      orderBy: { startAt: 'asc' },
      include: {
        organization: { select: { name: true, timezone: true } },
        branch: { select: { name: true, city: true } },
        service: { select: { name: true, durationMinutes: true } },
        organizationPatient: {
          include: { patientProfile: { include: { user: { select: { name: true, phone: true } } } } },
        },
      },
    }),
    prisma.clinicalEncounter.findMany({
      where: { doctorProfileId, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      take: 5,
      include: {
        organization: { select: { name: true, timezone: true } },
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        diagnoses: { select: { description: true }, take: 2 },
      },
    }),
    prisma.labOrder.count({ where: { doctorProfileId, status: { in: ['ORDERED', 'IN_PROGRESS'] } } }),
    prisma.imagingOrder.count({ where: { doctorProfileId, status: { in: ['ORDERED', 'IN_PROGRESS'] } } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.prescription.count({ where: { doctorProfileId, createdAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60_000) } } }),
  ]);

  const today = appointments.filter(
    (item) => zonedDateKey(item.startAt, item.organization.timezone) === zonedDateKey(now, item.organization.timezone),
  );
  const waiting = today.filter((item) => item.status === 'CHECKED_IN');
  const remaining = today.filter((item) => ['PENDING', 'CONFIRMED'].includes(item.status));
  const upcoming = appointments.filter((item) => item.startAt > now && !today.includes(item)).slice(0, 6);
  const completedToday = today.filter((item) => item.status === 'COMPLETED').length;
  const patientIds = new Set(appointments.map((item) => item.organizationPatientId));
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? `صباح الخير، ${user.name.replace(/^د\.\s*/, 'د. ')}` : `Good morning, ${user.name}`}
        subtitle={ar ? 'جدولك اليومي موزّع حسب موقع العمل، وكل موعد مرتبط بملف المريض في تلك المؤسسة.' : "Your day across practice locations. Every appointment is linked to the patient's file at that organization."}
        action={
          <Link href="/doctor/queue" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white">
            <ListOrdered className="h-4 w-4" /> {ar ? 'قائمة الانتظار' : 'Open queue'}
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'مواعيد اليوم' : "Today's visits"} value={today.length} hint={`${completedToday} ${ar ? 'مكتمل' : 'completed'}`} tone="blue" icon={<CalendarDays className="h-4 w-4" />} />
        <StatCard label={ar ? 'بانتظار الدخول' : 'Checked in'} value={waiting.length} hint={ar ? 'في قاعة الانتظار' : 'In the waiting room'} tone="amber" icon={<Clock className="h-4 w-4" />} />
        <StatCard label={ar ? 'نتائج معلقة' : 'Pending results'} value={pendingLabs + pendingImaging} hint={ar ? 'تحاليل وأشعة' : 'Labs and imaging'} tone="violet" icon={<FlaskConical className="h-4 w-4" />} />
        <StatCard label={ar ? 'رسائل غير مقروءة' : 'Unread alerts'} value={unread} hint={ar ? 'إشعارات الحساب' : 'Account notifications'} tone={unread ? 'rose' : 'slate'} icon={<Stethoscope className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title={ar ? `جدول اليوم (${today.length})` : `Today's schedule (${today.length})`}
          action={<Link href="/doctor/schedule" className="text-[10px] font-bold text-blue-600">{ar ? 'الجدول الكامل' : 'Full schedule'}</Link>}
        >
          {today.length ? (
            <div className="space-y-2">
              {today.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3">
                  <div className="w-14 shrink-0 rounded-lg bg-slate-50 py-1.5 text-center">
                    <p className="text-[11px] font-extrabold tabular-nums text-navy-900">{formatTimeInZone(item.startAt, item.organization.timezone, locale)}</p>
                    <p className="text-[8px] text-slate-400">{item.service.durationMinutes ?? ''}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-navy-900">{item.organizationPatient.patientProfile.user.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[9px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />{item.organization.name}</span>
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{item.branch.name}</span>
                      <span>{item.service.name}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} locale={locale} />
                    <Link href={`/doctor/patients/${item.organizationPatient.patientProfileId}?organization=${item.organizationId}`} className="text-[9px] font-bold text-blue-600">
                      {ar ? 'الملف' : 'Chart'}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title={ar ? 'لا مواعيد اليوم' : 'No visits today'}
              body={ar ? 'ستظهر هنا المواعيد المؤكدة في جميع مواقع عملك.' : 'Confirmed appointments across all your practice locations appear here.'}
            />
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title={ar ? 'مواعيد قادمة' : 'Coming up'}>
            {upcoming.length ? (
              <div className="space-y-2">
                {upcoming.slice(0, 4).map((item) => (
                  <div key={item.id} className="flex items-start gap-2.5 rounded-xl border border-slate-100 p-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><CalendarDays className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-bold text-navy-900">{item.organizationPatient.patientProfile.user.name}</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">{formatDateInZone(item.startAt, item.organization.timezone, locale)} · {formatTimeInZone(item.startAt, item.organization.timezone, locale)}</p>
                      <p className="mt-0.5 truncate text-[8px] text-slate-400">{item.organization.name} · {item.branch.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا مواعيد قادمة' : 'Nothing upcoming'}</p>
            )}
          </Panel>

          <Panel title={ar ? 'مؤشرات سريعة' : 'Quick links'}>
            <div className="grid gap-2">
              {[
                { href: '/doctor/encounters', icon: FileHeart, label: ar ? `الزيارات الموقعة (${encounters.length})` : `Signed encounters (${encounters.length})`, tone: 'bg-emerald-50 text-emerald-600' },
                { href: '/doctor/patients', icon: Users, label: ar ? `${patientIds.size} مريض في نطاق مواعيدك` : `${patientIds.size} patients in your schedule`, tone: 'bg-blue-50 text-blue-600' },
                { href: '/doctor/availability', icon: Clock, label: ar ? 'تعديل أوقات العمل' : 'Edit availability', tone: 'bg-amber-50 text-amber-600' },
                { href: '/doctor/messages', icon: Stethoscope, label: ar ? `الوصفات هذا الشهر (${prescriptions})` : `Prescriptions this month (${prescriptions})`, tone: 'bg-violet-50 text-violet-600' },
              ].map((item) => (
                <Link key={item.href} href={item.href} className="flex items-center gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5 transition hover:border-blue-200 hover:bg-blue-50/30">
                  <span className={`grid h-8 w-8 place-items-center rounded-lg ${item.tone}`}><item.icon className="h-4 w-4" /></span>
                  <span className="flex-1 text-[10px] font-bold text-navy-900">{item.label}</span>
                  <Arrow className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={ar ? 'آخر الزيارات الموقعة' : 'Recent signed encounters'} action={<Link href="/doctor/encounters" className="text-[10px] font-bold text-blue-600">{ar ? 'عرض الكل' : 'View all'}</Link>}>
          {encounters.length ? (
            <div className="space-y-2">
              {encounters.map((encounter) => (
                <div key={encounter.id} className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-navy-900">{encounter.organizationPatient.patientProfile.user.name}</p>
                    <p className="mt-0.5 text-[9px] text-slate-500">{encounter.organization.name} · {encounter.signedAt ? formatDateInZone(encounter.signedAt, encounter.organization.timezone, locale) : ''}</p>
                    <p className="mt-1 line-clamp-1 text-[9px] text-slate-400">{encounter.diagnoses.map((item) => item.description).join(' · ') || encounter.chiefComplaint || (ar ? 'زيارة موقعة' : 'Signed visit')}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا زيارات موقعة بعد' : 'No signed encounters yet'} body={ar ? 'تُعرض الزيارة بعد توقيعها.' : 'Encounters appear after signing.'} />
          )}
        </Panel>

        <Panel title={ar ? 'النتائج المعلقة' : 'Pending results'}>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href="/doctor/encounters?tab=labs" className="rounded-xl border border-slate-100 p-3 transition hover:border-blue-200">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600"><FlaskConical className="h-4 w-4" /></span>
              <p className="mt-2 text-lg font-extrabold text-navy-900">{pendingLabs}</p>
              <p className="text-[9px] text-slate-500">{ar ? 'طلبات مختبر مفتوحة' : 'Open lab orders'}</p>
            </Link>
            <Link href="/doctor/encounters?tab=imaging" className="rounded-xl border border-slate-100 p-3 transition hover:border-blue-200">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><ScanLine className="h-4 w-4" /></span>
              <p className="mt-2 text-lg font-extrabold text-navy-900">{pendingImaging}</p>
              <p className="text-[9px] text-slate-500">{ar ? 'طلبات أشعة مفتوحة' : 'Open imaging orders'}</p>
            </Link>
          </div>
          <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-[9px] leading-5 text-slate-500">
            {ar ? 'المواعيد القادمة تشمل ' + remaining.length + ' موعدًا متبقيًا اليوم.' : `${remaining.length} more appointment(s) remain today.`}
          </div>
        </Panel>
      </div>
    </div>
  );
}
