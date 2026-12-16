import { SiteHeader } from '@/components/site/site-header';
import { SiteFooter } from '@/components/site/site-footer';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';
import { getLocale } from '@/lib/i18n';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* One continuous ambient background behind every public section so
          adjacent sections share the same light glow instead of alternating
          blocks or hard dividers. The hero and footer paint their own grounds. */}
      <div className="site-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <div className="site-ambient-base absolute inset-0" />
        <div className="absolute -left-28 top-[-12%] h-[380px] w-[380px] rounded-full bg-red-200/30 blur-[110px] animate-float-slow" />
        <div className="absolute -right-24 top-[8%] h-[420px] w-[420px] rounded-full bg-blue-200/40 blur-[120px] animate-aurora" />
        <div className="absolute bottom-[-18%] left-[30%] h-[460px] w-[460px] rounded-full bg-[#c7ecff]/35 blur-[120px] animate-aurora-delayed" />
      </div>
      <SiteHeader />
      <main className="relative z-10 flex-1">{children}</main>
      <SiteFooter />
      <NabdAssistant locale={locale} surface="public" signedIn />
    </div>
  );
}
