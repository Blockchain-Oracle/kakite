// Everything a page needs to know about whoever signs to you: whether they stand there, which sentence they're at, what's said beside them and what can be pressed. The notch, Kakite's window and a web page only show it.
import type { Box } from '@kakite/core/asking/seeing'
import { madeFrom } from '@kakite/core/signing/made-from'
import { comesByItself } from '@kakite/core/signing/signer-now'
import { tellsOfSigner, wordsUnderThem } from '@kakite/core/signing/tells'
import { ASKS_AGAIN_MS, COMES_LATE_MS, STAYS, toPress, type ToPress } from '@kakite/core/signing/to-press'
import { partsOf, secondsFor } from '@kakite/core/signing/to-sign'
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import type { Lies, Signs } from '../engine/signer.ts'
import { useWays } from './me.ts'
import { useFacts } from './now.ts'
import { useSignedWords } from './signed-words.ts'
import { useStands } from './signs.ts'

const never = () => () => {}
/** True after they've waited this long for the same thing. */
function useLate(what: number | undefined, ms: number) {
  const [late, setLate] = useState<number>()
  useEffect(() => {
    if (what === undefined) return
    const timer = setTimeout(() => setLate(what), ms)
    return () => clearTimeout(timer)
  }, [what, ms])
  return what !== undefined && late === what
}

export type TheirSigning = ReturnType<typeof useTheSigner>
/** Marks words in another app. Says where all of it stands there, and if the sentence they're at could be found. Nothing when none of it can be seen. */
export type MarksThere = (
  what: 'selected' | 'letter' | null,
  part?: string,
) => Promise<{ box: Box; isMarked: boolean } | null>
function useSignedThere(
  lies: Lies | undefined,
  part: string | undefined,
  marks: MarksThere | undefined,
): { box?: Box; isMarked: boolean } {
  const [there, put] = useState<Awaited<ReturnType<MarksThere>>>(),
    mark = useEffectEvent(async (what: Lies, words: string | undefined, isStill: () => boolean) => {
      const its = (await marks?.(what, words).catch(() => null)) ?? null
      if (isStill()) put(its)
    }),
    unmark = useEffectEvent(() => void marks?.(null))
  useEffect(() => {
    if (!lies) return
    let isStill = true
    void mark(lies, part, () => isStill)
    return () => {
      isStill = false
    }
  }, [lies, part])
  useEffect(() => {
    if (!lies) return
    return () => {
      unmark()
      put(undefined)
    }
  }, [lies])
  // Nobody knows yet. Their own words don't come up for a moment only to go again.
  return there === undefined ? { isMarked: true } : (there ?? { isMarked: false })
}

export function useTheSigner({ shown }: Signs, marksThere?: MarksThere) {
  const signer = shown?.signer,
    now = useSyncExternalStore(
      signer?.listen ?? never,
      () => signer?.now,
      () => undefined,
    ),
    { answers } = useWays(),
    { size } = useStands(),
    { hands } = useFacts(),
    isBig = size === 'big',
    isShort = shown?.is === 'short',
    isHeld = Boolean(shown?.isHeld),
    /** They're asked about a link to it. Nothing else counts then. */ isAsked = Boolean(shown?.link)
  const phase = now?.phase,
    part = signer?.parts[now?.at ?? 0],
    isComing = Boolean(shown && !shown.fault && !isHeld && (!now || (phase === 'coming' && !now.isThere))),
    /** They can be seen. Between two sentences they stand still. */
    isUp = !isHeld && (phase === 'signing' || (phase === 'coming' && now!.isThere)),
    isOwn = Boolean(shown?.isOwn),
    /** Nobody has room right now. It asks again by itself, and says the same until somebody comes. */ isFull =
      comesByItself(now)

  // What it's about, sentence by sentence, and which of them this one is made from.
  const of = shown && !isOwn ? partsOf(shown.of).map(({ says }) => says) : undefined,
    at = !part || !of || shown?.from ? undefined : madeFrom(part.says, of),
    isExact = at !== undefined && of?.[at] === part?.says,
    lies = shown?.lies,
    isMarked = Boolean(shown && !shown.fault && phase !== 'done' && (phase !== 'words' || isFull)),
    here = useSignedWords(lies ? undefined : of, isUp ? at : undefined, isMarked),
    there = useSignedThere(isMarked ? lies : undefined, isUp && at !== undefined ? of?.[at] : undefined, marksThere),
    isOnScreen = isOwn || (isExact && (lies ? there.isMarked : here.isAll))

  const [full, setFull] = useState<number>()
  if (isFull && full !== shown?.id) setFull(shown?.id)
  useEffect(() => {
    if (!isFull || !signer) return
    const timer = setTimeout(signer.tryAgain, ASKS_AGAIN_MS)
    return () => clearTimeout(timer)
  }, [isFull, signer])
  const isLate = useLate(isComing ? shown?.id : undefined, COMES_LATE_MS)

  const tells =
      !shown || isHeld || isOwn || isAsked
        ? undefined
        : tellsOfSigner({
            now,
            fault: shown.fault,
            says: shown.says,
            isShort,
            isLate,
            wasFull: full === shown.id,
            isOnScreen,
            words: signer?.parts.map(({ says }) => says).join(' ') ?? '',
          }),
    /** Their hands are up, or it's being read what they've signed. Then the camera is what counts. */
    isTheirTurn = phase === 'waiting' && !isHeld && hands !== 'away',
    acts: ToPress[] =
      !shown || shown.fault || isOwn || isAsked || isTheirTurn
        ? []
        : toPress({ now: now ?? { phase: 'coming', at: 0, slower: false }, isShort, of: shown.of, isBig })
  return {
    shown,
    signer,
    isUp,
    isBig,
    isOwn,
    tells,
    acts,
    /** Nobody signs any more, and what can be pressed goes by itself after this long. */
    staysMs:
      !shown || isAsked
        ? undefined
        : isOwn
          ? phase === 'done' || phase === 'words'
            ? 0
            : undefined
          : phase === 'done'
            ? STAYS.afterMs
            : isHeld
              ? STAYS.stoppedMs
              : shown.fault || (phase === 'words' && !isFull)
                ? STAYS.failedMs
                : undefined,
    /** A film of Kakite's own didn't open, so it's written after all. */
    lost: phase === 'words' ? shown?.isOwn?.lost : undefined,
    /** Round all the words it's about. They stand beside those. */ box: lies ? there.box : here.box,
    /** What stands under them, and for how long. */
    words:
      part && shown && !isOwn && (isUp || isComing) && wordsUnderThem({ isOnScreen, answers })
        ? { at: now?.at ?? 0, says: part.says, from: shown.from, seconds: secondsFor([part]) }
        : undefined,
  }
}
