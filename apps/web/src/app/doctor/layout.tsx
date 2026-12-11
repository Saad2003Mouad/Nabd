import Link from 'next/link';
import {
  LayoutDashboard, CalendarDays, Users, MessagesSquare, UserRound, ListOrdered,
  Clock4, Stethoscope, Info, FileHeart,
} from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getPortalUser } from '@/lib/session';
import { PortalShell } from '@/components/portal/portal-shell';
import { doctorPatientChart } from '@/lib/demo-data';

export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await getPortalUser();

  const nav = [
    { href: '/doctor', label: t.doctor.dashboard, icon: LayoutDashboard },
    { href: '/doctor/queue', label: t.doctor.activeQueue, icon: ListOrdered },
    { href: '/doctor/schedule', label: t.doctor.globalSchedule, icon: CalendarDays },
    { href: '/doctor/patients', label: t.doctor.patients, icon: Users },
    { href: '/doctor/encounters', label: t.doctor.encounters, icon: FileHeart },
    { href: '/doctor/messages', label: t.doctor.messages, icon: MessagesSquare },
    { href: '/doctor/profile', label: t.doctor.profile, icon: UserRound },
  ];

  const secondaryNav = [
    { href: '/doctor/availability', label: t.doctor.availability, icon: Clock4 },
    { href: '/doctors', label: locale === 'ar' ? 'ملفي العام' : 'Public profile', icon: Stethoscope },
  ];

  const name = user?.name || (locale === 'ar' ? 'د. سارة العبسي' : 'Dr. Sara Alabsi');
  const initials = name.replace('د. ', '').split(' ').slice(0, 2).map((part) => part[0]).join('');

  return (
    <PortalShell
      locale={locale}
      portalLabel={locale === 'ar' ? 'بوابة الطبيب' : 'Doctor portal'}
      portalName={locale === 'ar' ? 'مركز نبض الطبي' : 'NABD Medical Center'}
      homeHref="/doctor"
      user={{
        name,
        role: locale === 'ar' ? 'استشارية طب الأسرة' : 'Family Medicine Consultant',
        email: user?.email || 'sara@nabd.demo',
        initials,
      }}
      nav={nav}
      secondaryNav={secondaryNav}
    >
      {!user && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            {locale === 'ar' ? 'وضع العرض التجريبي: بيانات وهمية لطبيب واحد ومؤسسة واحدة. ' : 'Demo preview: fictional data for one doctor and one organization. '}
            <Link href="/login?role=doctor" className="font-bold underline">{locale === 'ar' ? 'سجّل الدخول' : 'Sign in'}</Link>
          </p>
        </div>
      )}
      {children}
    </PortalShell>
  );
}
