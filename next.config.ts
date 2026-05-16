import type { NextConfig } from "next";
import path from "path";

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Strict security headers for all routes in production.
// Omitted in development to avoid interfering with hot-reload and DevTools.
const securityHeaders = IS_PRODUCTION
  ? [
      { key: 'X-DNS-Prefetch-Control', value: 'on' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
      {
        key: 'Content-Security-Policy',
        value: [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: https: blob:",
          "font-src 'self' data:",
          "connect-src 'self' wss: https:",
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; '),
      },
    ]
  : [];

const nextConfig: NextConfig = {
  // Only inject allowedDevOrigins in non-production builds
  ...(IS_PRODUCTION ? {} : { allowedDevOrigins: ['192.168.8.101'] }),

  async headers() {
    if (securityHeaders.length === 0) {
      return [];
    }

    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },

  // Turbopack resolver alias (Next.js 16 default bundler)
  turbopack: {
    resolveAlias: {
      '@prisma-generated/client': './prisma/generated/client/index.js',
    },
  },
  // Webpack alias for `next build` (production, non-turbo builds)
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@prisma-generated/client': path.resolve(
        process.cwd(),
        'prisma/generated/client/index.js'
      ),
    };
    return config;
  },
};

export default nextConfig;
