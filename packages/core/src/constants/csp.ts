import { SIGN_API } from './origins'

// One list for the web page, the Mac app and every worker file they load.
export const contentSecurityPolicy = (scripts: string, { connect = [], extra = [] }: { connect?: string[]; extra?: string[] } = {}) =>
  [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${scripts}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    "font-src 'self'",
    ['connect-src', "'self'", SIGN_API, ...connect].join(' '),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...extra,
  ].join('; ')
