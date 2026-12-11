import { getLocale } from '@/lib/i18n';
import { OrgAppointments } from '@/components/portal/org-appointments';

export default async function OrgAppointmentsPage() {
  const locale = await getLocale();
  return <OrgAppointments locale={locale} />;
}
