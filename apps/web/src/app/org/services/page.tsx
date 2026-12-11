import { getLocale } from '@/lib/i18n';
import { OrgServices } from '@/components/portal/org-services';

export default async function OrgServicesPage() {
  const locale = await getLocale();
  return <OrgServices locale={locale} />;
}
