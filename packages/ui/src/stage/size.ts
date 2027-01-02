// How large the talk is drawn: on its page, small over whatever else they look at, or as one line while nobody says anything.
import { spaceOnPage, type Page, type Size, type Space } from '@kakite/core/talk/who-stands-where'
import type { WhatStands } from '@kakite/core/talk/what-stands'
import { useState } from 'react'
import { useStays } from '../parts/stays.ts'
import type { OnStage } from './on-stage.ts'

/** After the last thing that was said it stays so long, and then only a line is left. */
const GOES_SMALL_MS = 9_000,
  /** The page lies on another screen, or so low that no picture fits over it. Then the small one hangs there. */ NO_ROOM =
    { width: 300, height: 200 }

/** They're waited for, or something of theirs is on its way. Nothing of that may go away by itself. */
const STAYS: readonly WhatStands['is'][] = [
  'types',
  'asks',
  'whose',
  'signs',
  'yours',
  'your turn',
  'their sign',
  'they type',
  'they learn',
  'names',
  'went off',
  'deaf',
]
export type Around = {
  /** The talk's own page, when it's open. */ page: Page | undefined
  /** The black hangs from here. */ middle: number
  /** How wide everything is. */ width: number
  housing: number
}
export function useSize(on: OnStage, { page, middle, width, housing }: Around) {
  const [isLooked, setIsLooked] = useState(false),
    { stands, trouble, stopped, isBusy, seats, isNaming } = on,
    isNeeded =
      isBusy ||
      STAYS.includes(stands.is) ||
      Boolean(trouble?.acts?.length) ||
      (stopped !== undefined && stopped.why !== 'said'),
    isDown = useStays(isNeeded || isLooked, GOES_SMALL_MS),
    space = page && spaceOnPage(page, middle, seats.length > 0 || isNaming),
    hasRoom = Boolean(space && space.width >= NO_ROOM.width && space.height >= NO_ROOM.height),
    size: Size = hasRoom ? 'page' : isDown ? 'small' : 'line'
  return {
    size,
    space: (size === 'page' ? { ...space, housing } : { width: width - 2 * BESIDE, height: 0, housing }) as Space,
    /** The one line was pressed. */
    opens() {
      setIsLooked(true)
      setTimeout(() => setIsLooked(false))
    },
  }
}
const BESIDE = 8
