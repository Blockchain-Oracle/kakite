import type { NextConfig } from 'next'
import { createMDX } from 'fumadocs-mdx/next'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { contentSecurityPolicy } from '@app/core/constants/csp'

const isDev = process.env.NODE_ENV === 'development'

// scripts/csp.ts swaps this for the fingerprints of each page's own inline scripts after the build.
const INLINE_SCRIPTS = "'sha256-INLINE'"

const csp = isDev
  ? contentSecurityPolicy("'unsafe-inline' 'unsafe-eval'")
  : contentSecurityPolicy(INLINE_SCRIPTS, { extra: ['upgrade-insecure-requests'] })

// The hand finder's two big files are kept packed too (packages/core/scripts/hand-files.mjs), for every browser that can unpack them.
const PACKED = { source: '/hands/:version/:file(.+\\.(?:wasm|task))', has: [{ type: 'header' as const, key: 'accept-encoding', value: '.*\\bbr\\b.*' }] }

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // Files ending in .lab.tsx or .lab.ts exist only while developing, so the live page never has them.
  pageExtensions: isDev ? ['tsx', 'ts', 'lab.tsx', 'lab.ts'] : ['tsx', 'ts'],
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
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
      ],
    },
    // Their address holds their version, so they never change.
    { source: '/hands/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/hands/:version/:file(.+\\.(?:wasm|task))', headers: [{ key: 'Vary', value: 'Accept-Encoding' }] },
    { ...PACKED, headers: [{ key: 'Content-Encoding', value: 'br' }] },
    { ...PACKED, source: '/hands/:version/:file(.+\\.wasm)', headers: [{ key: 'Content-Type', value: 'application/wasm' }] },
  ],
}

const docs = readdirSync(join(import.meta.dirname, 'content/docs')).flatMap((file) => (file.endsWith('.mdx') ? file.slice(0, -4) : []))

config.rewrites = async () => ({
  // Only the pages made ahead of time can run their scripts, so any other name goes straight to "This page doesn't exist".
  beforeFiles: [{ ...PACKED, destination: '/hands/:version/:file.br' }, { source: `/docs/:name((?!(?:${docs.join('|')})$)[^.]+)`, destination: '/no-such-page' }],
  // Each page of the docs as plain text: /docs/speeds.md
  afterFiles: [{ source: '/docs.md', destination: '/llms.mdx/docs.md' }, { source: '/docs/:path*.md', destination: '/llms.mdx/docs/:path*.md' }],
  fallback: [],
})

export default createMDX()(config)
