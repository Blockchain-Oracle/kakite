import type { NextConfig } from 'next'
import { join } from 'node:path'
import { contentSecurityPolicy } from '@app/core/constants/csp'

const isDev = process.env.NODE_ENV === 'development'

// scripts/csp.ts swaps this for the fingerprints of each page's own inline scripts after the build.
const INLINE_SCRIPTS = "'sha256-INLINE'"

const csp = isDev
  ? contentSecurityPolicy("'unsafe-inline' 'unsafe-eval'")
  : contentSecurityPolicy(INLINE_SCRIPTS, ['upgrade-insecure-requests'])

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  // Next writes its own AGENTS.md into the repo otherwise.
  agentRules: false,
  experimental: { globalNotFound: true, agentUpgrade: false },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
      ],
    },
  ],
}

export default config
