// What somebody signed, as it's handed over: the words, and the film they were read from.
import { cutOut, type Clip } from '@kakite/core/signing/film'
import type { Turn } from '@kakite/core/signing/turn'
import type { Said } from '@kakite/core/signing/turn-now'
import type { QueryClient } from '@tanstack/react-query'
import { keepSigned } from '../../data/films.ts'
import { carefulReading } from '../../data/letter-reviews.ts'
import { personNow, whenLeft, whileHere } from '../../data/me.ts'
import { lookAtLeft, readFilm } from '../../data/signing.ts'

export type Signed = {
  interval?: Pick<Said, 'from' | 'to'>
  /** The original utterance, before the writer expands a shortcut. */
  words: string
  clips: () => Promise<Clip[]>
  /**
   * Has the film read once more, by the careful one. That sends the whole film again, takes about half a minute and costs the same time again.
   * So it only happens when they ask for it, or before something goes out to somebody. Never by itself.
   */
  lookAgain: () => Promise<string>
  /** The film once more too, by the quick one. For a signed yes, which is only a second long. */
  makeSure: () => Promise<string>
}
export type Destination = (words: string, signed: Signed) => boolean | Promise<boolean>
export type Desk = {
  inOrder?: boolean
  pin: () => Destination | { ready: Promise<boolean>; deliver: Destination }
  hands?: () => ((words?: string) => void) | undefined
  busy?: (active: boolean) => void
  signing?: (active: boolean) => void
  discard?: () => boolean
  fold?: number
  small?: boolean
  expand?: boolean
}
/** All of it in words. There are only a few live places, so what the live line didn't bring is read from the film. */
export async function wordsOf(client: QueryClient, said: Said) {
  const live = await said.words
  if (live !== undefined) return live
  const parts = await said.rest(),
    read = parts.map((part) => (typeof part === 'string' ? part : readFilm(client, part, { careful: false })))
  return (await Promise.all(read)).join(' ').trim()
}
/** They went somewhere else before their words came. The words then wait on Home, and are never put into something else. */
export async function finishAway(client: QueryClient, turn: Turn, stillHere: () => boolean) {
  turn.done()
  if (turn.now.phase === 'reading')
    await new Promise<void>((settled) => {
      const stop = turn.listen(() => {
        if (turn.now.phase !== 'reading') {
          stop()
          settled()
        }
      })
    })
  const { phase, words } = turn.now
  try {
    const parts = phase === 'read' ? [words] : phase === 'film' ? await turn.rest() : undefined
    if (parts && stillHere()) await keepSigned(client, parts, personNow(client)?.id)
  } finally {
    turn.close()
  }
}

export const signedOf = (client: QueryClient, words: string, turn: Pick<Turn, 'films'>): Signed => {
  const stillHere = whileHere()
  let prepared: Promise<Clip[]> | undefined
  // Each model has its own request id. Re-opening the same reading uses
  // the same cut and id, even for a sentence inside a continuous session.
  const clips = () => (prepared ??= turn.films().then((parts) => Promise.all(parts.map(cutOut))))
  const read = async (careful: boolean) => {
    const abort = new AbortController(),
      stop = whenLeft(() => abort.abort())
    try {
      const parts = await clips()
      if (!stillHere()) return ''
      const readings = await Promise.all(
        parts.map(async (clip) =>
          careful
            ? (await carefulReading(client, clip, abort.signal)).words
            : readFilm(client, { ...clip, id: crypto.randomUUID() }, { careful, gone: abort.signal }),
        ),
      )
      return stillHere() ? readings.join(' ').trim() : ''
    } finally {
      stop()
      if (stillHere()) void lookAtLeft(client)
    }
  }
  return { words, clips, lookAgain: () => read(true), makeSure: () => read(false) }
}
