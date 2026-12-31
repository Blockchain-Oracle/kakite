// Signing back on a film, for whenever nobody can have a live place. It's the same picture as live: the colours above, and below what's cut out.
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Fault } from '@kakite/core/faults'
import { FILM_SIGNED_WITHIN_MS, SIGNER } from '@kakite/core/signing/numbers'
import type { ToSignBack } from '@kakite/core/signing/contract'
import { env } from './env.ts'
import { giveBack, take, type Asker } from './limits.ts'
import { saidNo, signFilm } from './sign-speak.ts'

const run = promisify(execFile)
/** Taken before it's made. Nobody signs this slowly. */
const SLOWEST_LETTERS_A_SECOND = SIGNER.lettersASecond / 2
const MADE_SMALL_WITHIN_MS = 15_000
/** Only so many at once: each takes a processor for half a second, and other people's requests go through the same one. */
const AT_ONCE = 2
let busy = 0
const waiting: (() => void)[] = []
async function inTurn<T>(work: () => Promise<T>) {
  if (busy >= AT_ONCE)
    await new Promise<void>((go) => {
      waiting.push(go)
    })
  else busy += 1
  try {
    return await work()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else busy -= 1
  }
}

/** 20 MB becomes about 200 kB. */
export async function madeSmall(film: Buffer): Promise<Buffer<ArrayBuffer>> {
  const room = await mkdtemp(join(tmpdir(), 'kakite-signed-')),
    [from, to] = [join(room, 'in.mov'), join(room, 'out.mp4')]
  try {
    await writeFile(from, film)
    await run(
      'ffmpeg',
      [
        '-v',
        'error',
        '-i',
        from,
        '-an',
        '-filter_complex',
        '[0:v]format=yuva444p,crop=trunc(iw/2)*2:trunc(ih/2)*2,split[a][b];[b]alphaextract,format=yuv420p[cut];[a]format=yuv420p[seen];[seen][cut]vstack',
        '-c:v',
        'libx264',
        '-profile:v',
        'main',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-bf',
        '0',
        '-g',
        '30',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        to,
      ],
      { timeout: MADE_SMALL_WITHIN_MS },
    )
    return await readFile(to)
  } finally {
    await rm(room, { recursive: true, force: true })
  }
}

/** One sentence. The film is kept nowhere: whoever asked for it has it. */
export async function signBack(who: { id: string; guest: boolean }, { signs, signer }: ToSignBack) {
  const asker: Asker = { id: who.id, guest: who.guest, test: env.testing },
    most = Math.ceil(signs.length / SLOWEST_LETTERS_A_SECOND) + 1
  const id = await take(asker, 'signing', most)
  let used = most
  try {
    const { film, seconds } = await signFilm(signs, signer, FILM_SIGNED_WITHIN_MS - MADE_SMALL_WITHIN_MS)
    used = seconds
    // It's paid by now, so when that goes wrong it's tried once more with the same one.
    return await inTurn(() => madeSmall(film).catch(() => madeSmall(film)))
  } catch (error) {
    // Refused before it began. Later than that, nobody knows if it was counted, so it stays counted here.
    if (saidNo(error)) used = 0
    throw error instanceof Fault ? error : new Fault('broke', error)
  } finally {
    await giveBack(id, who.id, used)
  }
}
