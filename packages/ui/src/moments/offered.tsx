// “Yes, at one”, “Not this week”, “Later”: a few answers to what somebody wrote, by their names. Pressing one is enough, and it waits for their yes like everything they say to others.
// They come by themselves only where that was allowed once. Otherwise “What should I say?” stands in their place.
import { whichAnswer } from '@kakite/core/cards/which-answer'
import type { AnAnswer } from '@kakite/core/asking/an-answer'
import { asksForAnswers, WHAT_TO_SAY, whichOffered, type Answers } from '@kakite/core/asking/answers'
import { asFault } from '@kakite/core/faults'
import { canAnswer, toAnswer } from '@kakite/core/inbox/to-answer'
import type { Thread } from '@kakite/core/inbox/thread'
import { languageName } from '@kakite/core/languages'
import { newStore } from '@kakite/core/store'
import { useEffect, useEffectEvent, useState } from 'react'
import { answersTo } from '../data/answering.ts'
import { Names } from '../parts/names.tsx'
import { useDayOf } from '../use/day-of.ts'
import { useOffersAnswers } from '../use/offers-answers.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { ANSWERS } from './card.tsx'
import { Line } from './line.tsx'
import type { Signable } from './signed-answers.ts'

export const GAVE_ORDERS = 'Something there gave me orders. I only listen to you.',
  WAITS_FOR_NONE = 'Nothing here waits for an answer from you.'

type Offer =
  | { is: 'looks' }
  | { is: 'there'; got: Answers }
  | { is: 'nothing'; tried: boolean }
  | { is: 'wrong'; says: string }

/** Nobody waits longer than that for a calendar. Then the hour stays open in the answer. */
const WAITS_FOR_DAY_MS = 2_500
/** If they're free then. Never what it is that they have: the answer goes to somebody else. */
function useFree(thread: Thread): { isLooking: boolean; found?: string } {
  const day = useDayOf(thread, undefined),
    [isLate, setIsLate] = useState(false),
    isLooking = Boolean(day?.isLooking)
  useEffect(() => {
    if (!isLooking) return
    const timer = setTimeout(() => setIsLate(true), WAITS_FOR_DAY_MS)
    return () => clearTimeout(timer)
  }, [isLooking])
  return {
    isLooking: isLooking && !isLate,
    ...(day?.isFree ? { found: day.about } : day?.isTaken && { found: 'You have something else then.' }),
  }
}

type Here = {
  /** Their answer so far. */ said: string | undefined
  /** It's becoming a card right now. */ isBusy: boolean
  /** They want to know what they could say, so it looks at once. */ isAsked?: boolean | undefined
  pick: (words: string, offered: AnAnswer[]) => void
}
export function useOffered(thread: Thread, { said, isBusy, isAsked = false, pick }: Here) {
  const engine = useEngine(),
    can = canAnswer(thread),
    comes = useOffersAnswers() && can,
    [kept] = useState(() => newStore<Offer | undefined>(undefined)),
    offer = useStore(kept),
    { isLooking, found } = useFree(thread),
    comesAtOnce = (comes || (isAsked && can)) && !isLooking
  const look = async (byItself: boolean) => {
      if (kept.now()?.is === 'looks') return
      const run: Offer = { is: 'looks' }
      kept.set(run)
      try {
        const got = await answersTo(engine, {
          ...toAnswer(thread),
          ...(found && { found }),
          ...(byItself && { byItself }),
        })
        if (kept.now() !== run) return
        // Nobody asked for it, so nobody has to hear that there's nothing.
        if (got.offered.length) kept.set({ is: 'there', got })
        else kept.set(byItself ? undefined : { is: 'nothing', tried: Boolean(got.tried) })
      } catch (error) {
        if (kept.now() === run) kept.set(byItself ? undefined : { is: 'wrong', says: asFault(error).says })
      }
    },
    comesNow = useEffectEvent(() => {
      if (!kept.now()) void look(!isAsked)
    })
  useEffect(() => {
    if (comesAtOnce) comesNow()
  }, [comesAtOnce])
  if (!can) return { asks: [], row: undefined }

  const all = offer?.is === 'there' ? offer.got.offered : [],
    offered = all.map(({ language: _, ...one }): AnAnswer => one),
    picks = (at: number) => pick(offered[at]!.words, offered),
    asks: Signable[] = isBusy
      ? []
      : [
          ...offered.map(({ says }, at) => ({
            says,
            hears: (words: string) => whichOffered(words, offered) === at,
            does: () => picks(at),
          })),
          { says: WHAT_TO_SAY, hears: asksForAnswers, does: () => void look(false) },
        ]
  return {
    /** What can be signed here beside an answer of their own. */ asks,
    row: (
      <div className="offered" data-looks={offer?.is === 'looks' ? '' : undefined}>
        {offer?.is === 'nothing' ? (
          <p>{offer.tried ? GAVE_ORDERS : WAITS_FOR_NONE}</p>
        ) : offer?.is === 'wrong' ? (
          <Line isBeside says={offer.says} again={() => void look(false)} />
        ) : offer?.is === 'there' ? (
          <>
            <Names
              label={ANSWERS}
              of={offered.map(({ says }) => says)}
              now={whichAnswer(said, offered)}
              pick={picks}
              isBusy={isBusy}
              hasKeys
            />
            {all[0]?.language && <p>It goes out in {languageName(all[0].language)}.</p>}
            {offer.got.tried && <p>{GAVE_ORDERS}</p>}
          </>
        ) : (
          <Names
            label={ANSWERS}
            of={[WHAT_TO_SAY]}
            pick={() => void look(false)}
            isBusy={offer?.is === 'looks' || isBusy}
          />
        )}
      </div>
    ),
  }
}
