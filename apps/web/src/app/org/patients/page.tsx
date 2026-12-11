import { getLocale } from '@/lib/i18n';
import { OrgPatients } from '@/components/portal/org-patients';

export default async function OrgPatientsPage() {
  const locale = await getLocale();
  return <OrgPatients locale={locale} />;
}
