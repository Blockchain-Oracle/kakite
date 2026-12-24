import { join } from 'node:path'
import { protocol, session } from 'electron'
import { contentSecurityPolicy } from '@app/core/constants/csp'
import { APP_HOST, APP_ORIGIN, APP_SCHEME } from '@app/core/constants/origins'

export const devUrl = process.env.ELECTRON_RENDERER_URL
export const appUrl = devUrl ?? `${APP_ORIGIN}/index.html`

export const isOurs = (url: string) => {
  const ours = new URL(appUrl)
  const other = URL.parse(url)
  return other?.protocol === ours.protocol && other.host === ours.host
}

// Has to run before the app is ready.
export function declareScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  ])
}

export function serveScreens() {
  protocol.registerSource(APP_SCHEME, {
    routes: [{ match: { host: APP_HOST }, source: { type: 'directory', root: join(import.meta.dirname, '../renderer') } }],
  })
  // Sent as a header, not a tag in the page: a worker only obeys the policy on its own file.
  session.defaultSession.webRequest.onHeadersReceived({ urls: [`${APP_ORIGIN}/*`] }, (details, reply) =>
    reply({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [contentSecurityPolicy('')],
      },
    }),
  )
}
