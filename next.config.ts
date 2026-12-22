import type { NextConfig } from 'next';

export default {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  headers: async () => [{
    source: '/:path*',
    headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ],
  }],
} satisfies NextConfig;
