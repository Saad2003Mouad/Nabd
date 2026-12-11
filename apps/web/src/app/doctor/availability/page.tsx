import { getLocale } from '@/lib/i18n';
import { AvailabilityEditor } from '@/components/portal/availability-editor';

export default async function DoctorAvailabilityPage() {
  const locale = await getLocale();
  return <AvailabilityEditor locale={locale} />;
}
