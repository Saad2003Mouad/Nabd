import { SiteHeader } from '@/components/site/site-header';
import { SiteFooter } from '@/components/site/site-footer';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';
import { getLocale } from '@/lib/i18n';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <NabdAssistant locale={locale} surface="public" />
    </div>
  );
}
