// Our own server's signing routes, as the two apps call them.
import * as z from 'zod/mini'
import { DEADLINE_MS, PIECE_BYTES, PIECE_TRIES, READING_CHECK_EVERY_MS } from '../constants/signing'
import {
  type Reader,
  type ReadingRequest,
  type Tidied,
  type TidyRequest,
  type TurnReport,
  type MisreadReport,
  type TranslateRequest,
  type Words,
  SigningError,
  allowance,
  livePass,
  reading,
  tidied,
  translated,
} from './contract'
import { type Call, asJson, ask, trouble } from './ask'
import { leftToday } from './left'

const nothing = z.object({})

export async function getLivePass({ avatar = false, ...call }: Call & { avatar?: boolean } = {}) {
  const pass = await ask(livePass, '/api/signing/pass', { ...call, ...asJson({ avatar }) })
  leftToday.set(pass.left)
  return pass
}

/** Counts a live turn: the whole of it when it starts, then only what was signed. */
export async function reportTurn({ id, base, ...report }: Call & { id: string } & TurnReport) {
  // Still sent if the page is closing.
  const { left } = await ask(allowance, `/api/signing/turns/${id}`, { base, keepalive: true, ...asJson(report, 'PUT') })
  leftToday.set(left)
}

export const tidy = ({ text, level, names, ...call }: Call & TidyRequest): Promise<Tidied> => ask(tidied, '/api/signing/tidy', { ...call, ...asJson({ text, level, names }) })
export const translate = async ({ text, to, ...call }: Call & TranslateRequest) => (await ask(translated, '/api/signing/translate', { ...call, ...asJson({ text, to }) })).text
/** Tells the people who make the reader what was really signed. Only ever after a press. */
export const reportMisread = ({ pieces, ...call }: Call & MisreadReport) => ask(nothing, '/api/signing/misread', { ...call, ...asJson({ pieces }) })

export const pause = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    }, { once: true })
  })

/** A clip and the name it was given when it was filmed. */
export type Filmed = { id: string; clip: Blob }

const piecesIn = (clip: Blob) => Math.max(1, Math.ceil(clip.size / PIECE_BYTES))
const typeOf = (clip: Blob): ReadingRequest['type'] => (clip.type.startsWith('video/webm') ? 'video/webm' : 'video/mp4')
const wasOffline = (error: unknown) => error instanceof SigningError && (error.failure === 'offline' || error.failure === 'unknown')
const isGone = (error: unknown) => error instanceof SigningError && error.failure === 'clip-gone'

async function sendPieces({ id, clip, ...call }: Filmed & Call) {
  for (let piece = 0; piece < piecesIn(clip); piece++) {
    const body = clip.slice(piece * PIECE_BYTES, (piece + 1) * PIECE_BYTES)
    const send = () => ask(nothing, `/api/signing/clips/${id}/${piece}`, { ...call, method: 'PUT', body })
    for (let tries = 1; ; tries++)
      try {
        await send()
        break
      } catch (error) {
        if (!wasOffline(error) || tries === PIECE_TRIES) throw error
        await pause(tries * 1_000, call.signal)
      }
  }
}

// Two readers read the same clip, so it's sent once.
const sent = new Map<string, Promise<void>>()

function sendOnce(filmed: Filmed & Call) {
  const sending = sent.get(filmed.id) ?? sendPieces(filmed)
  sent.set(filmed.id, sending)
  sending.catch(() => sent.delete(filmed.id))
  return sending
}

/** The quick model goes first, as it does live. The careful one checks it, so "both agree" means something. */
export const FIRST = { reader: 'quick', isCheck: false } as const
export const CHECK = { reader: 'careful', isCheck: true } as const

type ReadingWanted = Call & Filmed & { reader: Reader; isCheck?: boolean; hint?: string }

/** Asks for a clip to be read. Asking again about the same clip, however often, is one reading and is paid once. */
export async function startReading({ id, clip, reader, isCheck = false, hint, ...call }: ReadingWanted) {
  const wanted: ReadingRequest = { clip: id, pieces: piecesIn(clip), type: typeOf(clip), reader, isCheck, hint }
  const start = async () => {
    await sendOnce({ id, clip, ...call })
    return ask(allowance, '/api/signing/readings', { ...call, ...asJson(wanted) })
  }
  const { left } = await start().catch((error: unknown) => {
    if (!isGone(error)) throw error
    sent.delete(id)
    return start()
  })
  leftToday.set(left)
}

export async function readRecording(wanted: ReadingWanted): Promise<Words> {
  await startReading(wanted)
  return waitForWords(wanted)
}

/** The words of a clip that was already asked for, whenever that was. */
export async function waitForWords({ id, reader, base, signal, patience = DEADLINE_MS.recording }: Call & { id: string; reader: Reader; patience?: number }): Promise<Words> {
  const giveUpAt = performance.now() + patience
  while (performance.now() < giveUpAt) {
    await pause(READING_CHECK_EVERY_MS, signal)
    const now = await ask(reading, `/api/signing/readings/${id}/${reader}`, { base, signal }).catch((error: unknown) => {
      if (wasOffline(error)) return undefined // It goes on being read. Ask again.
      throw error
    })
    if (now?.status === 'done') return now.words
    if (now?.status === 'failed') throw trouble(now.failure)
  }
  throw new SigningError('too-slow')
}
