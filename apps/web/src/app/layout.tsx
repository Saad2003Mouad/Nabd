import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource/ibm-plex-sans-arabic/300.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './globals.css';
import { getDirection, getLocale } from '@/lib/i18n';

export const metadata: Metadata = {
  title: {
    default: 'NABD | نَبْض — منصة الرعاية الصحية الرقمية',
    template: '%s · NABD | نَبْض',
  },
  description:
    'نبض منصة صحية رقمية عالمية تربط المرضى بالأطباء والمؤسسات الصحية: حجز مواعيد، سجل طبي موحد، وموافقات خصوصية واضحة.',
  applicationName: 'NABD',
  keywords: ['NABD', 'نبض', 'healthcare', 'clinic', 'appointments', 'الرعاية الصحية', 'حجز مواعيد'],
  icons: {
    icon: '/brand/favicon.png',
    apple: '/brand/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#102C45',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      dir={getDirection(locale)}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <noscript>
          <style>{`.reveal{opacity:1 !important;transform:none !important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
