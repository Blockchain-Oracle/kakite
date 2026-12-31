// There's a talk, and nobody can see you sign: the camera is off, something else has it, or the signing is used up. It stands beside Type, because that's what works.
import type { FaultCode } from '@kakite/core/faults'
import type { Talk } from '@kakite/core/talk/talk'
import { VideoOff } from 'lucide-react'
import { useState } from 'react'
import { useAllowed } from '../data/camera-allowed.ts'
import { askForYes } from '../data/camera-yes.ts'
import { isUsedUp } from '../engine/signing.ts'
import { useSecondsLeft } from '../use/signing.ts'
import { useCamera } from '../use/camera.ts'
import { turnHands, useHands, useHandsNow } from '../data/talk-hands.ts'
import { device } from '../data/this-device.ts'
import { whenAgain } from '../parts/when.ts'
import { useEngine } from '../use/provider.tsx'

export type NoHandsNow = { says: string; act?: [string, () => void] }
const WHY: Partial<Record<FaultCode, string>> = {
  'camera-off': 'Your camera is off',
  'camera-taken': 'Another app has your camera',
  'camera-none': 'I can’t find a camera',
  'camera-gone': 'Your camera went away',
  'camera-lost': 'Your camera went away',
}
export function useNoHands(talk: Talk, type: () => void): NoHandsNow | undefined {
  const engine = useEngine(),
    { yes } = useCamera(),
    left = useSecondsLeft(),
    its = useHands(),
    turn = useHandsNow(its?.hands)?.turn,
    { openCameraSwitch } = device(),
    [hasTried, setHasTried] = useState(false)
  const fault = turn?.phase === 'failed' ? turn.fault : undefined,
    begin = () => its?.hands?.begin(),
    on = () => turnHands(engine, true)
  useAllowed(fault?.code === 'camera-off', begin)
  if (its?.talk !== talk) return undefined
  if (isUsedUp(left))
    return {
      says: left?.until ? `I’ve used up my signing until ${whenAgain(left.until)}` : 'I’ve used up my signing for now',
    }
  if (!its.hands)
    return {
      says: 'Your camera is off',
      act: ['Turn it on', () => (yes ? on() : askForYes({ no: () => {}, type, yes: on }))],
    }
  if (turn?.phase !== 'failed') return undefined
  if (fault?.code !== 'camera-off')
    return {
      says: (fault && WHY[fault.code]) ?? fault?.says.replace(/\.$/, '') ?? 'I can’t see you',
      act: ['Try again', begin],
    }
  // A browser that was told no doesn't ask again, so where the switch is has to be said.
  if (hasTried && !openCameraSwitch)
    return { says: 'Switch the camera on beside the address, at the top', act: ['Try again', begin] }
  return {
    says: 'Your camera is off',
    act: [
      'Turn it on',
      () => {
        setHasTried(true)
        if (openCameraSwitch) openCameraSwitch()
        else begin()
      },
    ],
  }
}
/** `isBefore`: nobody has talked yet, so what still works is said too. */
export const NoHands = ({ it: { says, act }, isBefore }: { it: NoHandsNow; isBefore: boolean }) => (
  <span className="no-hands" role="status">
    <VideoOff size={20} aria-hidden />
    {says}
    {!act && isBefore && '. Type, and I’ll say it.'}
    {act && (
      <button type="button" onClick={act[1]}>
        {act[0]}
      </button>
    )}
  </span>
)
