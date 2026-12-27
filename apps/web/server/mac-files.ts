import 'server-only'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { MAC_DOWNLOADS } from '@app/core/constants/origins'
import { dataDir } from './env'
import { NO_STORE } from './reply'

/** What the app asks to see if there's a new version. Written last, so it never names a file that isn't here yet. */
const NEWEST = 'latest-mac.yml'
const NAME = /^Kakite-[\w.-]+\.(?:dmg|zip)(?:\.blockmap)?$/
const TYPE: Record<string, string> = { dmg: 'application/x-apple-diskimage', zip: 'application/zip', yml: 'text/yaml; charset=utf-8' }

const pathOf = (name: string) => join(dataDir(), 'mac', name)
const notHere = () => new Response('Not found', { status: 404, headers: NO_STORE })

/** "bytes=5-", "bytes=5-9" or "bytes=-5". One part at a time: that's all a browser or our updater asks for. */
export function partOf(asked: string | null, size: number) {
  const [, from = '', to = ''] = asked?.match(/^bytes=(\d*)-(\d*)$/) ?? []
  if (!from && !to) return undefined
  const start = from ? Number(from) : Math.max(0, size - Number(to))
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1
  return start > end ? 'outside' : { start, end }
}

async function newestDmg(chip: string) {
  const list = await readFile(pathOf(NEWEST), 'utf8').catch(() => '')
  return [...list.matchAll(/url: (Kakite-[\w.-]+\.dmg)\s/g)].map(([, name]) => name).find((name) => name?.endsWith(`-${chip}.dmg`))
}

/** The Mac app and its updates, from our own disk. A download that breaks off can go on from where it stopped. */
export async function macFile(name: string, request: Request) {
  const chip = Object.entries(MAC_DOWNLOADS).find(([, download]) => download === name)?.[0]
  if (chip) {
    const newest = await newestDmg(chip)
    return newest ? new Response(null, { status: 307, headers: { ...NO_STORE, location: `/mac/${newest}` } }) : notHere()
  }
  if (name !== NEWEST && !NAME.test(name)) return notHere()
  const about = await stat(pathOf(name)).catch(() => undefined)
  if (!about?.isFile()) return notHere()

  const { size, mtimeMs } = about
  const tag = `"${size.toString(36)}-${Math.trunc(mtimeMs).toString(36)}"`
  const headers = new Headers({
    'accept-ranges': 'bytes',
    'content-type': TYPE[name.split('.').at(-1) ?? ''] ?? 'application/octet-stream',
    etag: tag,
    // A version's file never changes. Which one is newest does.
    'cache-control': name === NEWEST ? 'no-cache' : 'public, max-age=31536000, immutable',
  })
  if (name.endsWith('.dmg')) headers.set('content-disposition', `attachment; filename="${name}"`)

  const goesOn = request.headers.get('if-range')
  const part = goesOn && goesOn !== tag ? undefined : partOf(request.headers.get('range'), size)
  if (part === 'outside') return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } })
  headers.set('content-length', String(part ? part.end - part.start + 1 : size))
  if (part) headers.set('content-range', `bytes ${part.start}-${part.end}/${size}`)
  const status = part ? 206 : 200
  if (request.method === 'HEAD') return new Response(null, { status, headers })
  return new Response(Readable.toWeb(createReadStream(pathOf(name), part)) as ReadableStream, { status, headers })
}
