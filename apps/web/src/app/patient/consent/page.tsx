import { getLocale } from '@/lib/i18n';
import { ConsentCenter } from '@/components/portal/consent-center';

export default async function PatientConsentPage() {
  const locale = await getLocale();
  return <ConsentCenter locale={locale} />;
}
