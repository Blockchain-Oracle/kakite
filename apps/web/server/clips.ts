// Clips on their way to be read. They wait here in pieces, for a few minutes, and are then deleted.
import 'server-only'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CLIP_KEPT_MS, MAX_PIECES } from '@app/core/constants/signing'
import { SigningError } from '@app/core/signing/contract'
import type { Who } from './ledger'

const MOST_FILES = 200

const folder = join(tmpdir(), 'clips')
const fileOf = ({ person }: Who, clip: string, piece: number) => join(folder, `${person}.${clip}.${piece}`)
const places = Array.from({ length: MAX_PIECES }, (_, piece) => piece)

// Whatever an earlier run left behind goes before the first new clip.
let isReady: Promise<unknown> | undefined
const getReady = () => (isReady ??= rm(folder, { recursive: true, force: true }).then(() => mkdir(folder, { recursive: true, mode: 0o700 })))

const goingAway = new Map<string, NodeJS.Timeout>()

function deleteLater(who: Who, clip: string) {
  const name = fileOf(who, clip, 0)
  clearTimeout(goingAway.get(name))
  const timer = setTimeout(() => {
    goingAway.delete(name)
    for (const piece of places) void rm(fileOf(who, clip, piece), { force: true })
  }, CLIP_KEPT_MS)
  goingAway.set(name, timer.unref())
}

export async function keepPiece(who: Who, clip: string, piece: number, bytes: Uint8Array) {
  await getReady()
  if ((await readdir(folder)).length >= MOST_FILES) throw new SigningError('busy')
  await writeFile(fileOf(who, clip, piece), bytes, { mode: 0o600 })
  deleteLater(who, clip)
}

export async function wholeClip(who: Who, clip: string, pieces: number) {
  const parts = await Promise.all(
    places.slice(0, pieces).map((piece) => readFile(fileOf(who, clip, piece)).catch(() => undefined)),
  )
  // Too old, or we restarted. The browser still has it and sends it again.
  if (!parts.every((part) => part !== undefined)) throw new SigningError('clip-gone')
  return Buffer.concat(parts)
}
