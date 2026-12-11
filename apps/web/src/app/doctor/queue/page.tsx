import { getLocale } from '@/lib/i18n';
import { DoctorQueue } from '@/components/portal/doctor-queue';

export default async function DoctorQueuePage() {
  const locale = await getLocale();
  return <DoctorQueue locale={locale} />;
}
