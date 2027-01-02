import type { NextConfig } from 'next'
import { join } from 'node:path'

const YEAR_S = 31_536_000
/** The big files of what finds hands and tells voices apart also lie there packed, made by scripts/big-files.mjs. */
const PACKED = {
  source: '/:kind(hands|voices)/:version/:file(.+\\.(?:wasm|task|onnx))',
  has: [{ type: 'header' as const, key: 'accept-encoding', value: '.*\\bbr\\b.*' }],
}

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
  rewrites: async () => ({
    beforeFiles: [{ ...PACKED, destination: '/:kind/:version/:file.br' }],
    afterFiles: [],
    fallback: [],
  }),
  headers: async () => [
    {
      source: '/:kind(hands|voices|papers)/:path*',
      headers: [{ key: 'Cache-Control', value: `public, max-age=${YEAR_S}, immutable` }],
    },
    { source: PACKED.source, headers: [{ key: 'Vary', value: 'Accept-Encoding' }] },
    { ...PACKED, headers: [{ key: 'Content-Encoding', value: 'br' }] },
    {
      ...PACKED,
      source: '/:kind(hands|voices)/:version/:file(.+\\.wasm)',
      headers: [{ key: 'Content-Type', value: 'application/wasm' }],
    },
    {
      source: '/:path*',
      headers: [
        {
          key: 'Permissions-Policy',
          value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()',
        },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Strict-Transport-Security', value: `max-age=${YEAR_S}` },
      ],
    },
  ],
}

export default config
