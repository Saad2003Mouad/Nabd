import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/alexandria';
import '@fontsource/ibm-plex-sans-arabic/300.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './globals.css';
import { getDirection, getLocale } from '@/lib/i18n';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/site';
import { JsonLd } from '@/components/seo/json-ld';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'NABD | نبض — رعاية صحية رقمية تبدأ بنبضة واحدة',
    template: '%s · NABD | نبض',
  },
  description: SITE_DESCRIPTION,
  applicationName: 'NABD',
  generator: 'Next.js',
  referrer: 'origin-when-cross-origin',
  keywords: [
    'NABD',
    'نبض',
    'منصة صحية',
    'حجز موعد طبيب',
    'سجل طبي إلكتروني',
    'أطباء اليمن',
    'عيادات',
    'مستشفيات',
    'صحة رقمية',
    'digital health Yemen',
    'book doctor Yemen',
    'medical records',
    'healthcare platform',
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'healthcare',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'ar_YE',
    alternateLocale: ['en_US'],
    url: '/',
    siteName: SITE_NAME,
    title: 'NABD | نبض — رعاية صحية رقمية تبدأ بنبضة واحدة',
    description:
      'احجز موعدك، تابع سجلك الطبي، وتواصل مع فريق رعايتك في مكان واحد. منصة نبض الصحية الرقمية.',
    images: [
      {
        url: '/opengraph-image.png',
        width: 1200,
        height: 630,
        alt: 'NABD | نبض — منصة الرعاية الصحية الرقمية',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NABD | نبض — رعاية صحية رقمية',
    description: 'مواعيد مؤكدة، سجل طبي موحد، وخصوصية واضحة — في منصة واحدة.',
    images: ['/opengraph-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  icons: {
    icon: [
      { url: '/brand/nabd-mark-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/nabd-mark-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/brand/nabd-mark-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/brand/nabd-mark-180.png', sizes: '180x180', type: 'image/png' }],
    shortcut: '/brand/nabd-mark-32.png',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: 'default',
  },
  formatDetection: { telephone: false, address: false, email: false },
  other: {
    'geo.region': 'YE-SN',
    'geo.placename': "Sana'a",
  },
};

export const viewport: Viewport = {
  themeColor: '#071f33',
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
};

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'MedicalOrganization',
  '@id': `${SITE_URL}/#organization`,
  name: 'NABD | نبض',
  alternateName: 'نبض',
  url: SITE_URL,
  logo: absoluteUrl('/brand/nabd-logo.png'),
  image: absoluteUrl('/opengraph-image.png'),
  description: SITE_DESCRIPTION,
  medicalSpecialty: [
    'PrimaryCare',
    'Pediatric',
    'Cardiovascular',
    'Dermatology',
    'Psychiatric',
    'Obstetric',
  ],
  areaServed: { '@type': 'Country', name: 'Yemen' },
  address: {
    '@type': 'PostalAddress',
    addressLocality: "Sana'a",
    addressCountry: 'YE',
  },
  knowsLanguage: ['ar', 'en'],
};

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: SITE_URL,
  name: 'NABD | نبض',
  description: SITE_DESCRIPTION,
  inLanguage: ['ar', 'en'],
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE_URL}/doctors?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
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
        <JsonLd data={[organizationSchema, websiteSchema]} />
      </body>
    </html>
  );
}
