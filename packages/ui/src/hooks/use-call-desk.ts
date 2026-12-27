import { useState, useSyncExternalStore } from 'react'
import { type CallDesk, type CallNow, createCallDesk, NO_CALL } from '@app/core/calls/desk'
import type { MacSound } from '@app/core/calls/sound'
import { keptCalls } from '@app/core/calls/store'
import { tellCalls } from '@app/core/calls/told'
import type { Language } from '@app/core/i18n'
import { hintOf } from '@app/core/mine/words'
import { isKeeping } from './use-kept'
import { mayRemember } from './use-memory'
import { mineNow } from './use-mine'
import { askFirst } from './use-stay'
import { useStored } from './use-stored'

const hintNow = (names: readonly string[]) => hintOf(mineNow().words, names)

// One call at a time for the whole app. It goes on while they look at another page of ours.
let desk: CallDesk | undefined
const onTheServer = (): CallNow => NO_CALL

const RUNNING = new Set<CallNow['step']>(['opening', 'queue', 'on', 'back'])
/** Leaving ends the call, on whichever page of ours they are. The browser asks first. */
function askBeforeLeaving({ subscribe, get }: CallDesk) {
  subscribe(() => (RUNNING.has(get().step) ? addEventListener : removeEventListener)('beforeunload', askFirst))
}

export function useCallDesk({ base, language, mac }: { base?: string; language: Language; mac?: MacSound }) {
  const [mine] = useState(() => {
    if (desk) return desk
    // Whatever the memory couldn't be told when a call ended, it's told now.
    const onOver = () => void tellCalls({ mayRemember, base }).catch(() => {})
    onOver()
    desk = createCallDesk({ base, language, mayKeep: isKeeping, hintNow, mac, onOver })
    // The Mac's own windows would refuse to close and not say why.
    if (!base) askBeforeLeaving(desk)
    return desk
  })
  return [useSyncExternalStore(mine.subscribe, mine.get, onTheServer), mine] as const
}

/** The calls kept on this device. Nothing yet while they're being fetched. */
export const useKeptCalls = () => useStored(keptCalls)
