// Whoever signs to you, for a part of the screen: what they sign now, and what "sign this to me" is about.
import { isAtIt } from '@kakite/core/signing/signer-now'
import { createContext, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { How, Signs } from '../engine/signer.ts'
import { useNote } from './note.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** Whoever signs on this page. */
export function useSigns(): Signs {
  const { signer } = useEngine(),
    tell = useNote(),
    [here] = useState(() => signer.on(() => ({ page: document, tell }))),
    shown = useStore(signer.shown)
  useEffect(() => here.leaves, [here])
  return { ...here, shown: shown?.page === globalThis.document ? shown : undefined }
}

/** What's signed on this page right now, or was a moment ago. */
export function useSignsHere(): Signs['shown'] {
  const shown = useStore(useEngine().signer.shown)
  return shown?.page === globalThis.document ? shown : undefined
}
/** Somebody stands there and signs, or is on their way. Kakite's own lines don't count: what they're about stays in front. */
export function useIsSigned() {
  const shown = useSignsHere(),
    signer = shown?.signer,
    is = useSyncExternalStore(
      signer?.listen ?? never,
      () => !signer || isAtIt(signer.now),
      () => false,
    )
  return shown && !shown.isOwn && !shown.fault && !shown.isHeld && is ? shown : undefined
}

/** The camera waits for their hands as long as somebody signs to them. `isAt`: they're at it right now, and not at the end. */
export function useWaitsForHands({ shown }: Signs) {
  const signer = shown?.signer,
    phase = useSyncExternalStore(
      signer?.listen ?? never,
      () => signer?.now.phase,
      () => undefined,
    )
  return {
    mayBe: Boolean(shown?.isAnswerToSigning),
    isAt: signer ? phase === 'coming' || phase === 'signing' : Boolean(shown && !shown.fault),
  }
}
const never = () => () => {}

/** What would go out isn't what they saw signed any more. */
export const CHANGED = 'It changed a moment ago. Look at it once more.'
/** Asked for them, when something has to be read before it can be signed. */
export const WHAT_IT_SAYS = 'What does it say?',
  ALL_IT_SAYS = 'What does it say? All of it, every sentence.'
/** What "sign this to me" is about: the last thing that came and still lies there. */
export function useMeant() {
  const all = useRef<Meant[]>([]),
    means = useCallback((what: Meant) => {
      all.current = [...all.current, what]
      return () => {
        all.current = all.current.filter((one) => one !== what)
      }
    }, [])
  return { means, meant: useCallback(() => all.current.findLast(({ isOwn }) => !isOwn) ?? all.current.at(-1), []) }
}
export type Meant = {
  words: string
  how?: How
  /** It's only Kakite's own line. Theirs come first. */ isOwn?: boolean
  /** Nobody knows its words yet, like in a page somebody photographed. This has them read, and then they're signed. */ reads?: () => void
}

/* ---------- asking for it ---------- */

type Asks = {
  signTo: Signs['signTo']
  /** What's signed right now is gone, or not wanted any more. */ close: () => void
  own: Signs['own']
  isSigning: Signs['isSigning']
  /** They want the next answer signed. */ wants: Signs['wants']
  /** One of the words that stand beside whoever signs. */ press: Signs['press']
  /** What "sign this to me" means right now. What it gives back takes it away again. */ means: (
    what: Meant,
  ) => () => void
}
export const SignsContext = createContext<Asks>({
  signTo: async () => {},
  close: () => {},
  own: () => false,
  means: () => () => {},
  isSigning: () => false,
  wants: () => {},
  press: () => {},
})
