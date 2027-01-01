// What can get in the way while you sign, and what it says then. The words are the ones in context/design/app/step-2/over-your-screen.md.
import { cameraAllowed, camerasHere } from '@kakite/core/signing/camera'
import { MISSES_BEFORE_TYPING, TAKE_BACK_MS } from '@kakite/core/signing/numbers'
import type { TurnNow } from '@kakite/core/signing/turn-now'
import { useEffect, useState } from 'react'
import { useAudience } from '../look/audience.ts'
import { useAllowed } from '../use/allowed.ts'
import { device } from '../engine/device.ts'
import { Own } from './sign-it.tsx'
import { UsedUp } from './before-signing.tsx'
import { CameraFrame, TypeToAsk } from './lid.tsx'
import { useEngine } from '../use/provider.tsx'

/** `isResting`: hands that lie still belong to somebody who reads or thinks. That's no trouble. */
export function troubleIn(
  { help, blind, lastMinute, weak, instead, words }: TurnNow,
  isResting: boolean,
  /** Somebody else is there, and it has to be said what that means. */ others?: 'read' | 'send',
) {
  if (blind) return 'Sign, and tell me when you’re done.'
  if (help === 'two') return 'Which one is you?'
  if (help === 'dark') return 'It’s dark. Turn on a light.'
  if (help === 'covered') return 'Something covers the camera.'
  if (help === 'close' || (help === 'no-hands' && !isResting)) return 'A little further back.'
  if (others) return others === 'send' ? ONLY_YOU_SEND : 'I only read you.'
  if (lastMinute) return 'One more minute.'
  if (instead && !words) return 'Your phone isn’t there. This is another camera.'
  if (weak && !words) return 'Slow internet.'
  return undefined
}
export const ONLY_YOU_SEND = 'Only you can send it.'
/** Somebody else came into the picture. It's said once, long enough to read, and never while hands are up. */
const ONLY_YOU_MS = 3_200
export function useOthers({ withOthers, signing }: Pick<TurnNow, 'withOthers' | 'signing'>) {
  const [isSaid, setIsSaid] = useState(false)
  if (!withOthers && isSaid) setIsSaid(false)
  const says = withOthers && !signing && !isSaid
  useEffect(() => {
    if (!says) return
    const timer = setTimeout(() => setIsSaid(true), ONLY_YOU_MS)
    return () => clearTimeout(timer)
  }, [says])
  return says
}
/** Then there's no line either: it moves with hands, and it sees none. */
export const seesNothing = ({ help, blind }: Pick<TurnNow, 'help' | 'blind'>) =>
  blind || help === 'dark' || help === 'covered'

const SLOW_MS = 2000
/** Most of the time it's there before anybody could read this. */
export function Opening() {
  const [asks, setAsks] = useState(false),
    [isSlow, setIsSlow] = useState(false)
  useEffect(() => {
    void cameraAllowed().then((state) => setAsks(state === 'prompt'))
    const slow = setTimeout(() => setIsSlow(true), SLOW_MS)
    return () => clearTimeout(slow)
  }, [])
  // The browser's own question is easy to miss.
  if (asks) return <p className="say">Press Allow.</p>
  return isSlow ? <p className="say">Opening your camera</p> : null
}

export function Stopped({ now, goOn, close }: { now: TurnNow; goOn: () => void; close: () => void }) {
  const { sharing } = useAudience()
  return (
    <CameraFrame
      close={close}
      picture={now.picture}
      says={
        <>
          {now.words && !sharing && <p className="say got">{now.words}</p>}
          <p className="say">{now.fault?.says ?? 'Stopped.'}</p>
          <i className="runs-out" style={{ animationDuration: `${TAKE_BACK_MS}ms` }} aria-hidden />
        </>
      }
      acts={
        <button type="button" onClick={goOn}>
          I wasn’t done
        </button>
      }
    />
  )
}

/** Counted over all the turns on this page, because a second miss is often a new turn. */
let missed = 0
export function Nothing({ again, type, close }: { again: () => void; type: () => void; close: () => void }) {
  const [enough] = useState(() => missed + 1 >= MISSES_BEFORE_TYPING)
  return (
    <CameraFrame
      close={close}
      says={
        <p className="say">
          <Own>I didn’t see signing.</Own>
        </p>
      }
      acts={
        <>
          <button
            type="button"
            onClick={() => {
              missed += 1
              again()
            }}
          >
            Again
          </button>
          {enough && (
            <TypeToAsk
              type={() => {
                missed = 0
                type()
              }}
            />
          )}
        </>
      }
    />
  )
}

/** The next camera in the list, for when another app has this one, or it's gone. */
function useOtherCamera() {
  const engine = useEngine()
  const [others, setOthers] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    void camerasHere().then((all) => {
      const at = all.findIndex(({ id }) => id === engine.camera.now().id)
      setOthers(
        all.length > 1
          ? [...all.slice(at + 1), ...all.slice(0, at)].filter(({ id }) => id !== engine.camera.now().id)
          : [],
      )
    })
  }, [engine])
  return others[0]
}

/** They switched it on meanwhile: it carries on by itself. */
type NoCameraProps = {
  now: Pick<TurnNow, 'fault'>
  again: () => void
  type: () => void
  close: () => void
}
export function NoCamera({ now: { fault }, again, type, close }: NoCameraProps) {
  const engine = useEngine()
  const [shown, setShown] = useState(false),
    { openCameraSwitch: openSwitch } = device(),
    other = useOtherCamera()
  const { code, says } = fault ?? { code: 'broke' as const, says: '' }
  useAllowed(code === 'camera-off', again)
  if (code === 'your-day-used' || code === 'hours-used') return <UsedUp until={undefined} type={type} close={close} />
  const isOff = code === 'camera-off',
    how = openSwitch
      ? 'Switch Kakite on in that list.'
      : 'Press the sign beside the address, at the top, and switch the camera on.'
  return (
    <CameraFrame
      close={close}
      hasNone
      says={<p className="say">{shown ? how : <Own>{says}</Own>}</p>}
      acts={
        <>
          {isOff && !shown ? (
            <button
              type="button"
              className="main"
              onClick={() => {
                setShown(true)
                openSwitch?.()
              }}
            >
              Show me the switch
            </button>
          ) : (
            code !== 'cant-film' && (
              <button type="button" className="main" onClick={again}>
                Try again
              </button>
            )
          )}
          {!isOff && other && (
            <button
              type="button"
              onClick={() => {
                engine.camera.change({ id: other.id })
                again()
              }}
            >
              Another camera
            </button>
          )}
          <TypeToAsk type={type} />
        </>
      }
    />
  )
}
