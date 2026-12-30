// The page and everything on it, read once and kept in memory.
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

const KINDS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.webm': 'video/webm', '.mov': 'video/quicktime', '.woff2': 'font/woff2',
}
const SMALLER = new Set(['.html', '.js', '.css', '.svg', '.txt']), CHANGES = new Set(['.html', '.js', '.css'])

type File = { body: Buffer; small: Buffer | undefined; type: string; tag: string; keep: string }

export async function readFiles(folder: string) {
  const files = new Map<string, File>()
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    const end = extname(entry.name), type = KINDS[end]
    if (!entry.isFile() || !type) continue
    const path = join(entry.parentPath, entry.name), body = await readFile(path)
    files.set(`/${relative(folder, path).split(sep).join('/')}`, {
      body, type, small: SMALLER.has(end) ? gzipSync(body) : undefined, tag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`,
      keep: CHANGES.has(end) ? 'no-cache' : 'public, max-age=86400',
    })
  }
  return files
}

export function sendFile(request: IncomingMessage, response: ServerResponse, file: File) {
  const head: Record<string, string | number> = { 'content-type': file.type, 'cache-control': file.keep, etag: file.tag, 'accept-ranges': 'bytes', vary: 'accept-encoding' }
  if (file.type === KINDS['.woff2']) head['access-control-allow-origin'] = '*' // mail programs fetch our letters from their own address
  if (request.headers['if-none-match']?.includes(file.tag)) { response.writeHead(304, head).end(); return }
  // Safari only plays a film it can ask for in pieces.
  const piece = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '')
  if (piece && (piece[1] || piece[2])) {
    const size = file.body.length, from = piece[1] ? Number(piece[1]) : Math.max(0, size - Number(piece[2])), to = piece[1] && piece[2] ? Math.min(Number(piece[2]), size - 1) : size - 1
    if (from > to || from >= size) { response.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return }
    response.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 }).end(request.method === 'HEAD' ? undefined : file.body.subarray(from, to + 1))
    return
  }
  const small = file.small && /\bgzip\b/.test(String(request.headers['accept-encoding'])) ? file.small : undefined, body = small ?? file.body
  if (small) head['content-encoding'] = 'gzip'
  response.writeHead(200, { ...head, 'content-length': body.length }).end(request.method === 'HEAD' ? undefined : body)
}
