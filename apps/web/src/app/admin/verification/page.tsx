import { getLocale } from '@/lib/i18n';
import { AdminVerification } from '@/components/portal/admin-verification';

export default async function AdminVerificationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const params = await searchParams;
  const tab = params.tab === 'doctors' ? 'doctors' : 'orgs';
  return <AdminVerification locale={locale} initialTab={tab} />;
}
