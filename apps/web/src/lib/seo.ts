import type { Metadata } from 'next';

/**
 * Per-page metadata with a canonical URL, Open Graph, and Twitter card.
 * The root layout supplies metadataBase, icons, and the global fallback.
 */
export function pageMetadata({
  title,
  description,
  path,
  image = '/opengraph-image.png',
  imageWidth = 1200,
  imageHeight = 630,
  imageAlt,
  type = 'website',
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string;
  type?: 'website' | 'article' | 'profile';
  noIndex?: boolean;
}): Metadata {
  const titleWithBrand = `${title} · NABD | نبض`;
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      type,
      url: path,
      title: titleWithBrand,
      description,
      siteName: 'NABD | نبض',
      locale: 'ar_YE',
      alternateLocale: ['en_US'],
      images: [{ url: image, width: imageWidth, height: imageHeight, alt: imageAlt ?? titleWithBrand }],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleWithBrand,
      description,
      images: [image],
    },
  };
}
