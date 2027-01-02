// Everything that's drawn of the talk that's on, in one place: what stands there, who gets what you sign, who's there, and what isn't right. The black asks it, and so does the page under it.
import type { OpenSigner } from '@kakite/core/signing/signer'
import type { Talk } from '@kakite/core/talk/talk'
import { isTalkBusy, onItsWay, whatStands, YOURS } from '@kakite/core/talk/what-stands'
import { labelOf } from '@kakite/core/talk/who-gets-it'
import { useState } from 'react'
import { useBriefly, useStays } from '../parts/stays.ts'
import { useHands, useHandsNow } from '../use/hands.ts'
import { useOpenSigner } from '../use/open-signer.ts'
import { useEngine } from '../use/provider.tsx'
import { useNow, useTalk } from '../use/room.ts'
import { useStore } from '../use/store.ts'
import { useTable } from '../use/table.ts'
import { useTrouble } from './use-trouble.ts'

/** "Said out loud" stands there so long. */
const SAID_MS = 1_300,
  /** Long enough to read that your camera went off, and what brings it back. */ WENT_OFF_MS = 4_200

export type OnStage = ReturnType<typeof useOnStage>
export function useOnStage(talk: Talk) {
  const engine = useEngine(),
    now = useNow(talk),
    { stopped, isOnlyHeard = false } = useTalk(),
    gets = useStore(engine.whoGets.gets),
    { isTyping = false, isTheirSign = false, answer } = useStore(engine.stage.on),
    { seats, isNaming } = useTable(talk, now),
    its = useHands(),
    hands = its?.talk === talk ? its.hands : undefined,
    mine = useHandsNow(hands),
    signs = useOpenSigner(now.signer),
    trouble = useTrouble({ talk, now, signs, hands, isAround: isOnlyHeard && !hands }),
    isSaidNow = useStays(Boolean(onItsWay(now.lines)), SAID_MS),
    isBusy = isTalkBusy(now, signs?.phase),
    justWentOff = useBriefly(its?.off === 'no hands' && !hands, WENT_OFF_MS),
    signer = useWhoStands(now.signer, signs, Boolean(stopped) || (justWentOff && !isBusy))

  const last = now.lines.at(-1),
    turn = mine?.turn,
    there = seats.filter(({ isGone }) => !isGone),
    names = there.flatMap(({ name }) => name ?? []),
    isForKakite = gets.to === 'kakite' && gets.at === 'types'
  const stands = whatStands({
    now,
    gets,
    mine: { isUp: Boolean(turn?.begun), isRead: Boolean(mine?.isReading), words: turn?.words ?? '' },
    types: isForKakite ? 'kakite' : isTyping ? (isNaming ? 'table' : 'them') : undefined,
    isStopped: Boolean(stopped),
    hasAnswer: Boolean(answer),
    isNaming,
    hasTrouble: Boolean(trouble),
    isTheirSign,
    signsAt: signs && signs.phase !== 'done' ? signs.at : undefined,
    hasGoneOff: justWentOff && !isBusy,
    ...(isSaidNow && last?.by === 'you' && last.is === 'said' && { justSaid: last }),
  })
  return {
    talk,
    now,
    stands,
    /** It's yours to say something. */ isYours: YOURS.includes(stands.is),
    /** At your picture. */ label: labelOf(gets, names, there.length),
    gets,
    names,
    seats,
    isNaming,
    hands,
    turn,
    isReading: Boolean(mine?.isReading),
    signs,
    signer,
    trouble,
    answer,
    stopped,
    isOnlyHeard,
    isTheirSign,
    isBusy,
  }
}

/** They stay between two sentences, and until the next one is there. When nobody listens any more, or your camera went off by itself, they go, until there's something to sign again. */
function useWhoStands(signer: OpenSigner | undefined, signs: OpenSigner['now'] | undefined, rests: boolean) {
  const [stood, setStood] = useState<OpenSigner>(),
    [isAway, setIsAway] = useState(false),
    isGone = signs?.phase === 'words'
  if (signer && signs?.isThere && !isGone && stood !== signer) setStood(signer)
  if (rests && !isAway) setIsAway(true)
  if (!rests && isAway && (signs?.phase === 'coming' || signs?.phase === 'signing')) setIsAway(false)
  return isGone || isAway ? undefined : stood
}
