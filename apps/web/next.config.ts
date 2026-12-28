import type { NextConfig } from 'next'
import { join } from 'node:path'

const YEAR_S = 31_536_000

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  transpilePackages: ['@kakite/core', '@kakite/emails', '@kakite/server', '@kakite/ui'],
  reactCompiler: true,
  poweredByHeader: false,
  // Its button sits on top of ours.
  devIndicators: false,
  images: { unoptimized: true },
  // It writes its own instructions for coding agents into the project. Ours are enough.
  agentRules: false,
  experimental: { agentUpgrade: false },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Strict-Transport-Security', value: `max-age=${YEAR_S}` },
      ],
    },
  ],
}

export default config
