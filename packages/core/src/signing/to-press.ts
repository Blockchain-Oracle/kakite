// What stands there to press while somebody signs to you, when you've stopped them, and when they've gone.
import { comesByItself, type SignerNow } from './signer-now.ts'
import { partsOf, secondsFor, type ToSigner } from './to-sign.ts'

export type SignerPress = Exclude<ToSigner, 'link' | 'back' | 'wait'>
export type ToPress = { is: SignerPress; says: string; /** What they most likely want. */ isMain?: boolean }

/** After this long nobody has pressed anything, and it goes. */
export const STAYS = { afterMs: 6_000, stoppedMs: 9_000, /** Nobody could come. */ failedMs: 60_000 } as const
/** Somebody has to come first. After this long it says that they're on their way. */
export const COMES_LATE_MS = 5_000
/** Nobody has room for you right now. It asks again by itself. */
export const ASKS_AGAIN_MS = 6_000

const A_MINUTE = 55
/** "1 min", "20 sec". */
export const lastsFor = (seconds: number) =>
  seconds < A_MINUTE ? `${Math.max(5, Math.round(seconds / 5) * 5)} sec` : `${Math.round(seconds / 60)} min`
export const allOfIt = (words: string) => `All of it · ${lastsFor(secondsFor(partsOf(words)))}`

export function toPress({
  now,
  isShort,
  of,
  isBig,
}: {
  now: Pick<SignerNow, 'phase' | 'at' | 'slower' | 'fault'>
  /** Only the short version is signed. */ isShort: boolean
  /** What it was made from. */ of: string
  isBig: boolean
}): ToPress[] {
  const { phase, at, slower } = now,
    stop: ToPress = { is: 'stop', says: 'Stop' },
    all: ToPress[] = isShort ? [{ is: 'all', says: allOfIt(of) }] : [],
    how: ToPress[] = [
      slower ? { is: 'usual', says: 'Faster' } : { is: 'slower', says: 'Slower' },
      isBig ? { is: 'smaller', says: 'Smaller' } : { is: 'bigger', says: 'Bigger' },
    ],
    again: ToPress = { is: 'again', says: 'Again' },
    main = (list: ToPress[]) => list.map((one, i) => (i ? one : { ...one, isMain: true }))
  if (phase === 'words') return comesByItself(now) ? [stop] : []
  if (phase === 'done') return isShort ? [...main(all), again, ...how] : [again, ...how]
  if (phase === 'waiting')
    return [...main([{ is: 'go on', says: 'Go on' }]), ...all, ...(at > 0 && !isShort ? [again] : []), ...how]
  return [stop, ...main(all)]
}
