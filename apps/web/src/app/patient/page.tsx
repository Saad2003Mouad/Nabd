import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CalendarPlus,
  Clock,
  FileHeart,
  FlaskConical,
  MapPin,
  MessagesSquare,
  Pill,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone, formatTimeInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

export default async function PatientDashboard() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, patientProfileId } = await requirePatient('/patient');
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [upcoming, recentEncounters, consents, unread, organizations, signedThisMonth] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        organizationPatient: { patientProfileId },
        startAt: { gte: now },
        status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] },
      },
      orderBy: { startAt: 'asc' },
      take: 4,
      include: {
        organization: { select: { name: true, slug: true, timezone: true } },
        branch: { select: { name: true, city: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true, durationMinutes: true, price: true, currency: true } },
      },
    }),
    prisma.clinicalEncounter.findMany({
      where: { organizationPatient: { patientProfileId }, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      take: 4,
      include: {
        organization: { select: { name: true, timezone: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        diagnoses: { select: { description: true }, take: 2 },
      },
    }),
    prisma.patientConsent.findMany({
      where: { patientProfileId },
      orderBy: { grantedAt: 'desc' },
      take: 4,
      include: { granteeOrganization: { select: { name: true } } },
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.organizationPatient.findMany({
      where: { patientProfileId },
      orderBy: { updatedAt: 'desc' },
      include: { organization: { select: { name: true, type: true, city: true } } },
    }),
    prisma.clinicalEncounter.count({
      where: {
        organizationPatient: { patientProfileId },
        status: 'SIGNED',
        signedAt: { gte: monthStart },
      },
    }),
  ]);

  const next = upcoming[0];
  const activeConsents = consents.filter((consent) => consent.status === 'ACTIVE').length;
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? `أهلًا، ${user.name.split(' ').slice(0, 2).join(' ')}` : `Welcome, ${user.name}`}
        subtitle={ar ? 'صحتك ومواعيدك وسجلاتك في مكان واحد، مربوطة بملفك الحقيقي.' : 'Your health, appointments, and records in one place, linked to your real file.'}
        action={
          <Link href="/patient/book" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-4 text-xs font-bold text-white">
            <CalendarPlus className="h-4 w-4" /> {ar ? 'حجز موعد' : 'Book appointment'}
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'مواعيد قادمة' : 'Upcoming'} value={upcoming.length} hint={ar ? 'خلال الأيام القادمة' : 'In the coming days'} tone="blue" icon={<CalendarDays className="h-4 w-4" />} />
        <StatCard label={ar ? 'ملفات صحية' : 'Patient files'} value={organizations.length} hint={ar ? 'لدى مؤسسات مختلفة' : 'Across organizations'} tone="violet" icon={<Building2 className="h-4 w-4" />} />
        <StatCard label={ar ? 'زيارات موقعة' : 'Signed visits'} value={signedThisMonth} hint={ar ? 'هذا الشهر' : 'This month'} tone="emerald" icon={<FileHeart className="h-4 w-4" />} />
        <StatCard label={ar ? 'إشعارات غير مقروءة' : 'Unread alerts'} value={unread} hint={ar ? 'تحديثات حسابك' : 'Account updates'} tone={unread ? 'amber' : 'slate'} icon={<Bell className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-navy-900 via-[#173f46] to-[#1d5962] p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-200 rtl:tracking-normal">{ar ? 'موعدك القادم' : 'Your next appointment'}</p>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-blue-100">{ar ? 'مؤكد من قاعدة البيانات' : 'Live from the database'}</span>
          </div>
          {next ? (
            <div className="mt-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-2xl font-extrabold">{formatTimeInZone(next.startAt, next.organization.timezone, locale)}</p>
                  <p className="mt-1 text-[11px] font-semibold text-blue-100">{formatDateInZone(next.startAt, next.organization.timezone, locale)}</p>
                </div>
                <StatusBadge status={next.status} locale={locale} />
              </div>
              <div className="mt-4 grid gap-2 text-[11px] sm:grid-cols-2">
                <p className="flex items-center gap-2 text-blue-50"><Stethoscope className="h-4 w-4 text-coral-200" />{next.doctorProfile.user.name}</p>
                <p className="flex items-center gap-2 text-blue-50"><Building2 className="h-4 w-4 text-blue-200" />{next.organization.name}</p>
                <p className="flex items-center gap-2 text-blue-50"><MapPin className="h-4 w-4 text-blue-200" />{next.branch.name}{next.branch.city ? ` · ${next.branch.city}` : ''}</p>
                <p className="flex items-center gap-2 text-blue-50"><FileHeart className="h-4 w-4 text-blue-200" />{next.service.name}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/patient/appointments" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[10px] font-bold text-navy-900">
                  {ar ? 'إدارة الموعد' : 'Manage appointment'} <Arrow className="h-3.5 w-3.5" />
                </Link>
                <Link href="/patient/records" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-4 text-[10px] font-bold text-white">
                  {ar ? 'ملفي الصحي' : 'My record'}
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-blue-200/70" />
              <p className="mt-2 text-sm font-bold">{ar ? 'لا توجد مواعيد قادمة' : 'No upcoming appointments'}</p>
              <p className="mt-1 text-[10px] leading-5 text-blue-100/70">{ar ? 'اختر طبيبًا وموقع عمل مناسبًا لك.' : 'Choose a doctor and a practice location that suits you.'}</p>
              <Link href="/patient/book" className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[10px] font-bold text-navy-900">
                {ar ? 'احجز الآن' : 'Book now'} <Arrow className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </section>

        <Panel title={ar ? 'إجراءات سريعة' : 'Quick actions'}>
          <div className="grid gap-2">
            {[
              { href: '/patient/book', icon: CalendarPlus, label: ar ? 'حجز موعد جديد' : 'Book a new appointment', tone: 'bg-blue-50 text-blue-600' },
              { href: '/patient/messages', icon: MessagesSquare, label: ar ? 'رسائل العيادة' : 'Clinic messages', tone: 'bg-violet-50 text-violet-600' },
              { href: '/patient/records', icon: FileHeart, label: ar ? 'عرض السجل الصحي' : 'View health record', tone: 'bg-emerald-50 text-emerald-600' },
              ...(process.env.NABD_FEATURE_REFERRALS === 'true' ? [{ href: '/patient/referrals', icon: FileHeart, label: ar ? 'مراجعة الإحالات الطبية' : 'Review medical referrals', tone: 'bg-blue-50 text-blue-600' }] : []),
              { href: '/patient/consent', icon: ShieldCheck, label: ar ? 'إدارة الموافقات' : 'Manage consents', tone: 'bg-amber-50 text-amber-600' },
            ].map((item) => (
              <Link key={item.href} href={item.href} className="flex items-center gap-2.5 rounded-xl border border-slate-100 px-3 py-2.5 transition hover:border-blue-200 hover:bg-blue-50/30">
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${item.tone}`}><item.icon className="h-4 w-4" /></span>
                <span className="flex-1 text-[11px] font-bold text-navy-900">{item.label}</span>
                <Arrow className="h-3.5 w-3.5 text-slate-300" />
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title={ar ? 'آخر الزيارات' : 'Recent visits'}
          action={<Link href="/patient/records" className="text-[10px] font-bold text-blue-600">{ar ? 'عرض الكل' : 'View all'}</Link>}
        >
          {recentEncounters.length ? (
            <div className="space-y-2">
              {recentEncounters.map((encounter) => (
                <div key={encounter.id} className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Stethoscope className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-navy-900">{encounter.doctorProfile.user.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-500">{encounter.organization.name} · {encounter.signedAt ? formatDateInZone(encounter.signedAt, encounter.organization.timezone, locale) : ''}</p>
                    <p className="mt-1 line-clamp-1 text-[10px] text-slate-400">
                      {encounter.diagnoses.length ? encounter.diagnoses.map((item) => item.description).join(' · ') : encounter.chiefComplaint || (ar ? 'زيارة موقعة' : 'Signed visit')}
                    </p>
                  </div>
                  <StatusBadge status={encounter.status} locale={locale} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا توجد زيارات موقعة بعد' : 'No signed visits yet'} body={ar ? 'تظهر الزيارات هنا بعد توقيع الطبيب عليها.' : 'Visits appear here after the doctor signs them.'} />
          )}
        </Panel>

        <Panel title={ar ? 'ملفاتي لدى المؤسسات' : 'My organization files'}>
          {organizations.length ? (
            <div className="space-y-2">
              {organizations.map((file) => (
                <div key={file.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-navy-900">{file.organization.name}</p>
                    <p className="mt-0.5 text-[9px] text-slate-400">{file.fileNumber} · {file.organization.city || ''}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-500">{file.organization.type}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Building2 className="h-5 w-5" />} title={ar ? 'لا توجد ملفات بعد' : 'No files yet'} body={ar ? 'يُنشأ الملف تلقائيًا عند أول حجز.' : 'A file is created automatically on your first booking.'} />
          )}
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[10px]">
            <span className="text-slate-500">{ar ? 'الموافقات النشطة' : 'Active consents'}</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-600"><ShieldCheck className="h-3.5 w-3.5" />{activeConsents}</span>
          </div>
        </Panel>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Pill, label: ar ? 'الوصفات الطبية' : 'Prescriptions', href: '/patient/records' },
          { icon: FlaskConical, label: ar ? 'نتائج المختبر' : 'Lab results', href: '/patient/records' },
          { icon: Clock, label: ar ? 'سجل المواعيد' : 'Appointment history', href: '/patient/appointments' },
        ].map((item) => (
          <Link key={item.label} href={item.href} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:shadow-sm">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-500"><item.icon className="h-5 w-5" /></span>
            <span className="text-[11px] font-bold text-navy-900">{item.label}</span>
            <Arrow className="ms-auto h-4 w-4 text-slate-300" />
          </Link>
        ))}
      </div>
    </div>
  );
}
