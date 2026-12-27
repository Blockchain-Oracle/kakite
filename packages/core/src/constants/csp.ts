import { SIGN_API } from './origins'

// One list for the web page, the Mac app and every worker file they load.
export const contentSecurityPolicy = (scripts: string, { server = [], extra = [] }: { /** Where our own server is, when that isn't where the page is. */ server?: string[]; extra?: string[] } = {}) =>
  [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${scripts}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    ["img-src 'self' blob: data:", ...server].join(' '),
    "media-src 'self' blob:",
    "font-src 'self'",
    ['connect-src', "'self'", SIGN_API, ...server].join(' '),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...extra,
  ].join('; ')
