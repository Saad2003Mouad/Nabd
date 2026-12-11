import path from 'node:path';
import type { NextConfig } from 'next';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(path.resolve(__dirname, '../..'));

const nextConfig: NextConfig = {
  transpilePackages: [
    '@nabd/ui-web',
    '@nabd/design-tokens',
    '@nabd/contracts',
    '@nabd/auth',
    '@nabd/core',
    '@nabd/db',
  ],
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts'],
    serverActions: { bodySizeLimit: '4mb' },
  },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async rewrites() {
    // On Vercel, the platform-level rewrite in vercel.json sends /api/* to the
    // API service. Only proxy locally, where both apps run on separate ports.
    if (process.env.VERCEL) return [];
    const apiUrl = process.env.NABD_API_URL || 'http://localhost:4000';
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(self)' },
        ],
      },
    ];
  },
};

export default nextConfig;
