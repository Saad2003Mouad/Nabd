import path from 'node:path';
import type { NextConfig } from 'next';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(path.resolve(__dirname, '../..'));

const nextConfig: NextConfig = {
  transpilePackages: ['@nabd/auth', '@nabd/core', '@nabd/db', '@nabd/contracts'],
  poweredByHeader: false,
  outputFileTracingIncludes: {
    '/api/v1/org/invoices/[id]/pdf': ['./src/assets/fonts/**/*'],
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      {
        // Keep belt-and-suspenders no-store on all private/clinical/auth endpoints,
        // while letting public non-PHI catalog & media routes control edge CDN caching.
        source: '/api/:path((?!v1/public/doctors$|v1/public/organizations$|v1/public/media/.*).*)',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
};

export default nextConfig;
