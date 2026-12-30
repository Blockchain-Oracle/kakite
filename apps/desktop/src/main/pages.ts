// Our pages have an address of their own, kakite://app. Their files are in the app. What they ask our server goes through here,
// because the main program keeps the sign-in: a page never sees it, and Electron wouldn't keep it for one.
import { extname, join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { FROM } from '@kakite/core/device'
import { FOR } from '@kakite/core/me'
import { app, net, protocol, session, systemPreferences } from 'electron'

declare const KAKITE_SERVER: string
declare const KAKITE_LIVE: string

const SCHEME = 'kakite', HOME = `${SCHEME}://app`
const SIGN_SPEAK = 'https://api.sign-speak.com'
/** Only these go on to our server. */
const PASSED_ON = ['content-type', FROM, FOR]

export type PageName = 'window' | 'over' | 'glass'
/** The window has places in it, each with its own address. The shape over the screen is one page, and so is the glass under it. */
export const pageAt = (name: PageName, path = '/') => (name === 'window' ? `${HOME}${path}` : `${HOME}/${name}.html`)
export const isOurs = (address: string) => address === HOME || address.startsWith(`${HOME}/`)

const RULES = [
  `default-src 'self'`,
  `script-src 'self' 'wasm-unsafe-eval'`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' blob: data:`,
  `media-src 'self' blob:`,
  `font-src 'self' data:`,
  `connect-src 'self' ${new URL(KAKITE_LIVE).origin} ${SIGN_SPEAK}`,
  `worker-src 'self' blob:`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'none'`,
  `frame-ancestors 'none'`,
].join('; ')

/** Has to be said before the app is ready. */
export const nameScheme = () => protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }])

export function openPages() {
  const ours = session.defaultSession
  ours.setUserAgent(`Kakite/${app.getVersion()} (Macintosh; Mac OS X) ${ours.getUserAgent()}`)
  protocol.handle(SCHEME, (asked) => {
    const { pathname, search } = new URL(asked.url)
    return pathname.startsWith('/api/') ? passOn(asked, pathname + search) : file(pathname)
  })
  // Our own pages, the camera, and the microphone for a talk. Nothing else, for nobody else.
  ours.setPermissionCheckHandler((_page, wants, from) => isOurs(from) && (wants === 'media' || wants === 'clipboard-sanitized-write'))
  ours.setPermissionRequestHandler((page, wants, answer, details) => {
    const wanted = wants === 'media' && 'mediaTypes' in details ? (details.mediaTypes ?? []) : []
    if (!isOurs(page.getURL())) return answer(false)
    // A pretend camera or microphone, for our own checks, isn't the Mac's to give.
    if (wanted.length && app.commandLine.hasSwitch('use-fake-device-for-media-stream')) return answer(true)
    if (wanted.length) return void Promise.all(wanted.map((type) => systemPreferences.askForMediaAccess(type === 'video' ? 'camera' : 'microphone'))).then((all) => answer(all.every(Boolean)), () => answer(false))
    answer(wants === 'clipboard-sanitized-write')
  })
}

async function passOn(asked: Request, path: string) {
  const headers = new Headers({ origin: new URL(KAKITE_SERVER).origin })
  for (const name of PASSED_ON) { const value = asked.headers.get(name); if (value) headers.set(name, value) }
  const body = asked.method === 'GET' ? undefined : await asked.arrayBuffer()
  const answer = await session.defaultSession.fetch(KAKITE_SERVER + path, { method: asked.method, headers, credentials: 'include', redirect: 'manual', ...(body?.byteLength && { body }) })
  const back = new Headers(answer.headers)
  back.delete('set-cookie')
  // It's unpacked by now.
  back.delete('content-encoding')
  back.delete('content-length')
  return new Response(answer.body, { status: answer.status, headers: back })
}

const folder = join(import.meta.dirname, '../renderer')

async function file(path: string) {
  // "/library/018f…" is a place inside the window, and not a file.
  const isPage = !extname(path) || path.endsWith('.html'), wanted = normalize(join(folder, extname(path) ? decodeURIComponent(path) : 'window.html'))
  if (!wanted.startsWith(folder + sep)) return new Response(null, { status: 404 })
  const found = await net.fetch(pathToFileURL(wanted).href).catch(() => new Response(null, { status: 404 }))
  if (!isPage) return found
  return new Response(found.body, { status: found.status, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': RULES } })
}
