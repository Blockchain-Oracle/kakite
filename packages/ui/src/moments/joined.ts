// Several things stand there at once, and one of them is in front. What they sign is for that one, and the others still hear what stops them.
import { saidToCard } from '@kakite/core/cards/card'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { use } from 'react'
import { InAnswer, useShape, type InFront } from '../frame/shape-context.ts'

/** Any words that say nothing to a card. What they signed was for the one in front, and the one that's going out hears only that somebody signed. */
const FOR_ANOTHER = '…'

/** Something lies open in place of their letter, and that's what they look at. */
export const liesOpen = (front: InFront | undefined) => Boolean(front?.file ?? front?.lies)

/** `leaving`: they've had their yes and go out in a moment. */
export function joined(
  front: InFront | undefined,
  leaving: readonly InFront[],
  first: NonNullable<InFront['heard']>,
): InFront {
  const isForFront = (words: string) =>
    Boolean(front?.confirm) && ['send', 'drop'].includes(saidToCard(words, true) ?? '')
  return {
    ...front,
    ...(leaving.length && { counts: true }),
    said(what) {
      // A no costs nothing. But whoever types the next answer never stops the one before.
      if (what !== 'back' || !leaving.length) return front?.said(what)
      for (const one of leaving) one.said('back')
      return ''
    },
    // “Close” said to a paper that lies open is for the paper, and not for everybody who waits.
    heard: (words) => (liesOpen(front) ? front?.heard?.(words) : undefined) ?? first(words) ?? front?.heard?.(words),
    hands() {
      const its = front?.hands?.(),
        others = leaving.map((one) => one.hands?.())
      return (words) => {
        its?.(words)
        for (const end of others) end?.(words !== undefined && isForFront(words) ? FOR_ANOTHER : words)
      }
    },
  }
}

/** Gives each of them its own place to say what can be said to it. `join` makes one of all of it, and is asked again whenever one of them changes. */
export function useJoined(join: (of: (key: string) => InFront | undefined) => InFront) {
  const { inFront } = useShape(),
    isAnswer = use(InAnswer),
    parts = useRef(new Map<string, InFront>()),
    joins = useRef(join),
    takesAway = useRef<() => void>(undefined)
  const put = useCallback(() => {
    takesAway.current?.()
    takesAway.current = inFront({ ...joins.current((key) => parts.current.get(key)), isAnswer })
  }, [inFront, isAnswer])
  useLayoutEffect(() => {
    joins.current = join
  })
  // After everything in it, so it's never about how they were before.
  useEffect(() => put())
  useEffect(() => () => takesAway.current?.(), [])
  return {
    /** For `PartOf` around one of them. */
    putOf: (key: string) => (part: InFront) => {
      parts.current.set(key, part)
      put()
      return () => {
        if (parts.current.get(key) === part) parts.current.delete(key)
      }
    },
    partOf: (key: string) => parts.current.get(key),
  }
}
