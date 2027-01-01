import path from 'node:path';
import type { NextConfig } from 'next';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(path.resolve(__dirname, '../..'));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: [
    '@nabd/ui-web',
    '@nabd/design-tokens',
    '@nabd/contracts',
    '@nabd/auth',
    '@nabd/core',
    '@nabd/db',
  ],
  outputFileTracingExcludes: {
    '*': ['./public/downloads/**/*'],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts'],
    serverActions: { bodySizeLimit: '4mb' },
    authInterrupts: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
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
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
        ],
      },
    ];
  },
};

export default nextConfig;
