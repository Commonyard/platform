import type { NextConfig } from 'next';

export default {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  experimental: { serverActions: { bodySizeLimit: '6mb' } }, // a project's picture
  // Files read while the site runs, that Next.js cannot find by itself.
  outputFileTracingIncludes: {
    '/**': ['./db/migrations/*.sql', './project-template/**/*', './db/samples/*.webp', './node_modules/@electric-sql/pglite/dist/*'],
  },
  headers: async () => [{
    source: '/:path*',
    headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ],
  }],
} satisfies NextConfig;
