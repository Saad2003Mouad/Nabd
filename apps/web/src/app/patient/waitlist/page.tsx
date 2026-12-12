import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { CancelWaitlistButton } from '@/components/portal/waitlist-actions';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

export default async function PatientWaitlistPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/waitlist');
  const items = await prisma.appointmentWaitlist.findMany({ where: { patientProfileId, status: { in: ['WAITING', 'NOTIFIED'] } }, orderBy: { createdAt: 'desc' }, take: 50, include: { organization: { select: { name: true, slug: true } }, branch: { select: { name: true } }, doctorProfile: { select: { user: { select: { name: true } } } } } });
  return <div className="space-y-5">
    <PageHeader title={ar ? 'قائمة انتظار المواعيد' : 'Appointment waitlist'} subtitle={ar ? 'تُطابق طلباتك مع الطبيب والموقع واليوم المحدد. إشعار توفر الموعد لا يحجزه تلقائيًا.' : 'Requests match your chosen doctor, location, and day. A slot notification does not book the appointment automatically.'} action={<Link href="/patient/book" className="inline-flex min-h-9 items-center rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white">{ar ? 'حجز موعد' : 'Book an appointment'}</Link>} />
    {items.length ? <div className="space-y-3">{items.map((item) => <Panel key={item.id}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-[11px] font-bold text-navy-900">{item.doctorProfile.user.name}</h2><p className="mt-1 break-words text-[10px] text-slate-600">{item.organization.name}{item.branch ? ` · ${item.branch.name}` : ''}</p><p className="mt-1 inline-flex items-center gap-1 text-[9px] text-slate-500"><CalendarClock className="h-3 w-3" />{item.preferredDate}</p><p className="mt-1 text-[9px] font-semibold text-blue-700">{item.status === 'NOTIFIED' ? (ar ? 'تم إشعارك بتوفر موعد؛ راجع الحجز للتأكد من الأوقات الحالية.' : 'A slot opened; check booking for current availability.') : (ar ? 'بانتظار توفر موعد مطابق.' : 'Waiting for a matching slot.')}</p></div><div className="flex flex-wrap gap-2"><Link href={`/patient/book?doctor=${item.doctorProfileId}&organization=${item.organization.slug}`} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 text-[9px] font-bold text-navy-800">{ar ? 'فتح الحجز' : 'Open booking'}</Link><CancelWaitlistButton id={item.id} locale={locale} /></div></div>
    </Panel>)}</div> : <EmptyState icon={<CalendarClock className="h-5 w-5" />} title={ar ? 'لا توجد طلبات انتظار' : 'No waitlist requests'} body={ar ? 'عند عدم توفر أوقات في يوم محدد، يمكنك الانضمام لقائمة الانتظار من شاشة الحجز.' : 'When no times are available for a selected day, join the waitlist from booking.'} action={<Link href="/patient/book" className="text-[10px] font-bold text-blue-700">{ar ? 'ابدأ الحجز' : 'Start booking'}</Link>} />}
  </div>;
}
