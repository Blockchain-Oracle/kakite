// Gives out the Mac app. It's here because our web program can't say how big a file is, and then nobody sees how long a download takes.
// The files are put in one folder by apps/desktop/release.sh.
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { NEWEST } from '@kakite/core/device/mac-app'

const GIVEN = /^\/mac\/((?:Kakite-\d+\.\d+\.\d+\.(dmg|zip))|newest\.json)$/
const TYPES: Record<string, string> = { dmg: 'application/x-apple-diskimage', zip: 'application/zip' }

/** Says if the question was for this. */
export function gives(
  { url = '', method, headers }: IncomingMessage,
  answer: ServerResponse,
  folder: string | undefined,
): boolean {
  if (!url.startsWith('/mac/')) return false
  void give(GIVEN.exec(url), headers, method, answer, folder).catch(() => {
    if (answer.headersSent) answer.destroy()
    else answer.writeHead(404).end()
  })
  return true
}

async function give(
  asked: RegExpExecArray | null,
  { range, 'if-range': same }: IncomingMessage['headers'],
  method: string | undefined,
  answer: ServerResponse,
  folder: string | undefined,
) {
  const [, name, kind = ''] = asked ?? []
  if (!name || !folder || (method !== 'GET' && method !== 'HEAD')) return void answer.writeHead(404).end()
  const file = join(folder, name),
    { size, mtimeMs } = await stat(file),
    mark = `"${size}-${Math.round(mtimeMs)}"`
  // The rest of a download that was cut off, as long as it's still the same file.
  const part = !same || same === mark ? partOf(range, size) : undefined
  if (part === 'none') return void answer.writeHead(416, { 'content-range': `bytes */${size}` }).end()
  const { from, to } = part ?? { from: 0, to: size - 1 }
  answer.writeHead(part ? 206 : 200, {
    'content-type': TYPES[kind] ?? 'application/json',
    'content-length': to - from + 1,
    'accept-ranges': 'bytes',
    etag: mark,
    'x-content-type-options': 'nosniff',
    // One version's file never changes. Which one is the newest does.
    'cache-control': name === NEWEST ? 'no-store' : 'public, max-age=31536000, immutable',
    ...(kind && { 'content-disposition': `attachment; filename="${kind === 'dmg' ? 'Kakite.dmg' : name}"` }),
    ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }),
  })
  if (method === 'HEAD') return void answer.end()
  await pipeline(createReadStream(file, { start: from, end: to }), answer)
}

/** "bytes=100-", "bytes=0-99" and "bytes=-100". Several parts at once are answered with all of it, which is allowed. */
function partOf(range: string | undefined, size: number): { from: number; to: number } | 'none' | undefined {
  const [, first = '', last = ''] = /^bytes=(\d*)-(\d*)$/.exec(range ?? '') ?? []
  if (!first && !last) return undefined
  const from = first ? Number(first) : Math.max(0, size - Number(last)),
    to = first && last ? Math.min(Number(last), size - 1) : size - 1
  return from > to || from >= size ? 'none' : { from, to }
}
