import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NABD | نبض — رعاية صحية رقمية',
    short_name: 'NABD | نبض',
    description:
      'منصة نبض الصحية الرقمية: مواعيد، سجل طبي موحد، رسائل آمنة، وموافقات خصوصية واضحة.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4f9fd',
    theme_color: '#071f33',
    lang: 'ar',
    dir: 'rtl',
    categories: ['health', 'medical', 'productivity'],
    icons: [
      {
        src: '/brand/nabd-mark-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/nabd-mark-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/brand/nabd-mark-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      { name: 'احجز موعدًا', short_name: 'حجز', url: '/patient/book' },
      { name: 'دليل الأطباء', short_name: 'الأطباء', url: '/doctors' },
      { name: 'مقالات صحية', short_name: 'مقالات', url: '/articles' },
    ],
  };
}
