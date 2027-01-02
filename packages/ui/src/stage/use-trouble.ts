// What isn't right in the talk that's on. What decides is core/talk/trouble.ts. Here it's told what this device can do about it, and what your camera says.
import type { FaultCode } from '@kakite/core/faults'
import type { OpenSigner } from '@kakite/core/signing/signer'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { inTheWay, troubleOf, type Trouble, type Ways } from '@kakite/core/talk/trouble'
import { whenAgain } from '@kakite/core/when'
import { useState } from 'react'
import { device } from '../engine/device.ts'
import type { Hands } from '../engine/hands.ts'
import { isUsedUp } from '../engine/signing.ts'
import { troubleIn } from '../moments/camera-trouble.tsx'
import { useBriefly } from '../parts/stays.ts'
import { useAllowed } from '../use/allowed.ts'
import { useHandsNow } from '../use/hands.ts'
import { big } from '../use/phrases.ts'
import { useEngine } from '../use/provider.tsx'
import { useSecondsLeft } from '../use/signing.ts'

/** So long it says that it couldn't read you. */
const MISSED_MS = 5_000,
  /** And that it still listens to a quiet room. */ QUIET_MS = 7_000

type Its = {
  talk: Talk
  now: TalkNow
  signs: OpenSigner['now'] | undefined
  hands: Hands | undefined
  /** They talk around you, and not to you. */ isAround: boolean
  /** In another app. What's about you stands at the camera there, and only what's about them beside it. */ isInApp: boolean
}
export function useTrouble({ talk, now, signs, hands, isAround, isInApp }: Its): Trouble | undefined {
  const engine = useEngine(),
    [hasBeenTold, setHasBeenTold] = useState(false),
    { openMicSwitch } = device(),
    camera = useCameraTrouble(hands),
    isQuiet = useBriefly(Boolean(now.isQuiet), QUIET_MS)
  const ways: Ways = {
    type: () => engine.stage.types(true),
    large: (words) => big.set({ words }),
    openMicSwitch:
      openMicSwitch &&
      (() => {
        setHasBeenTold(true)
        openMicSwitch()
      }),
    hasBeenTold,
    tellWhere: () => setHasBeenTold(true),
    copyAddress: device().over ? undefined : () => void navigator.clipboard.writeText(location.href),
  }
  if (isInApp) return inTheWay(talk, now, signs)
  const its = troubleOf(talk, now, signs, ways, isAround ? 'around' : 'them')
  return (
    its ??
    camera ??
    (isQuiet
      ? { is: 'quiet', says: 'I’m still listening.', acts: [['Stop', () => engine.room.stopsListening()]] }
      : undefined)
  )
}

const WHY: Partial<Record<FaultCode, string>> = {
  'camera-off': 'Your camera is off.',
  'camera-taken': 'Another app has your camera.',
  'camera-none': 'I can’t find a camera.',
  'camera-gone': 'Your camera went away.',
  'camera-lost': 'Your camera went away.',
}
/** Why you can't be seen, or can't be read. */
export function useCameraTrouble(hands: Hands | undefined): Trouble | undefined {
  const left = useSecondsLeft(),
    now = useHandsNow(hands),
    turn = now?.turn,
    { openCameraSwitch } = device(),
    [hasTried, setHasTried] = useState(false),
    hasMissed = useBriefly(now?.missed !== undefined, MISSED_MS),
    fault = turn?.phase === 'failed' ? turn.fault : undefined,
    begin = () => hands?.begin()
  useAllowed(fault?.code === 'camera-off', begin)
  if (!hands || !turn) return undefined
  if (isUsedUp(left))
    return {
      is: 'hands',
      says: left?.until
        ? `I’ve used up my signing until ${whenAgain(left.until)}.`
        : 'I’ve used up my signing for now.',
    }
  if (turn.phase === 'failed') {
    const says = (fault && WHY[fault.code]) ?? fault?.says ?? 'I can’t see you.'
    if (fault?.code !== 'camera-off') return { is: 'hands', says, acts: [['Try again', begin]] }
    // A browser that was told no doesn't ask again, so where the switch is has to be said.
    return hasTried && !openCameraSwitch
      ? {
          is: 'hands',
          says: 'Switch the camera on beside the address, at the top.',
          acts: [['Try again', begin]],
        }
      : {
          is: 'hands',
          says,
          acts: [
            [
              'Turn it on',
              () => {
                setHasTried(true)
                if (openCameraSwitch) openCameraSwitch()
                else begin()
              },
            ],
          ],
        }
  }
  const says = turn.phase === 'opening' ? undefined : troubleIn(turn, true)
  if (says) return { is: 'hands', says, ...(turn.blind && { acts: [['I’m done', hands.done]] }) }
  if (hasMissed && now.missed)
    return {
      is: 'hands',
      says: now.missed === 'nothing' ? 'I couldn’t read that.' : now.missed.says,
      more: 'Sign it once more, or type it.',
    }
  return undefined
}
