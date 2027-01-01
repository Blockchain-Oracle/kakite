// Your camera while you talk with somebody. It stays on, so nobody presses anything: you sign, and they hear it.
import { getHandFinder } from '@kakite/core/signing/hands'
import type { Talk } from '@kakite/core/talk/talk'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { askForYes } from '../use/may-i.ts'
import { isUsedUp } from '../engine/signing.ts'
import { useSecondsLeft } from '../use/signing.ts'
import { useCamera } from '../use/camera.ts'
import { useAudience } from '../look/audience.ts'
import { UsedUp } from '../moments/before-signing.tsx'
import { CameraFrame } from '../moments/lid.tsx'
import { NoCamera, Opening, seesNothing, troubleIn } from '../moments/camera-trouble.tsx'
import { useEngine } from '../use/provider.tsx'

/** Somebody learns a sign: what the camera is for then. */
export const THEY_TRY = { signing: 'Watching', waiting: 'Now you try. I’m watching.' },
  THEY_LEARN = { signing: 'Watching', waiting: 'Sign what they should learn' }

/** What stands beside the picture: while they sign, and while they don't. */
type SaysThere = { signing: ReactNode; waiting: ReactNode }
export function TalkCamera({
  talk,
  type,
  says,
  suspended,
}: {
  talk: Talk
  type: () => void
  says?: SaysThere
  suspended?: boolean
}) {
  const engine = useEngine(),
    { yes } = useCamera(),
    left = useSecondsLeft(),
    [offFor, setOff] = useState<Talk>(),
    off = () => setOff(talk),
    types = () => {
      off()
      type()
    }
  useEffect(() => {
    void getHandFinder()
  }, [])
  // A private question releases the shared track, never the user's choice.
  if (suspended) return null
  if (offFor === talk || !yes)
    return (
      <p className="orelse off">
        <button
          type="button"
          onClick={() => {
            setOff(undefined)
            if (!yes) askForYes(engine, { no: off, type: types })
          }}
        >
          Turn the camera on
        </button>{' '}
        to sign to them
      </p>
    )
  if (isUsedUp(left)) return <UsedUp until={left?.until} type={types} close={off} />
  return <Watches talk={talk} type={types} off={off} says={says} />
}

function Watches({
  talk,
  type,
  off,
  says,
}: {
  talk: Talk
  type: () => void
  off: () => void
  says?: SaysThere | undefined
}) {
  const engine = useEngine(),
    { sharing } = useAudience()
  const [hands] = useState(() => engine.turns.forTalk(talk, document))
  useEffect(() => {
    hands.begin()
    return () => {
      hands.close()
      void engine.signing.lookAtLeft()
    }
  }, [engine, hands])
  const { turn, isReading, missed } = useSyncExternalStore(hands.listen, () => hands.now),
    { phase, picture, track, help, blind, signing } = turn
  useEffect(() => {
    engine.link.showsThem(talk, track, Boolean(picture?.isTurned))
    return () => engine.link.showsThem(talk, undefined, false)
  }, [engine, talk, track, picture])
  if (phase === 'failed') return <NoCamera now={turn} again={hands.begin} type={type} close={off} />
  const reads = isReading && !signing,
    trouble = troubleIn(turn, true)
  return (
    <CameraFrame
      picture={picture}
      moves={seesNothing(turn) ? undefined : hands}
      reads={reads}
      isTrouble={Boolean(trouble)}
      pick={help === 'two' ? hands.pick : undefined}
      quietly={reads ? 'Reading your signs' : sharing ? 'Camera on. Your picture is hidden while you share.' : ''}
      closes="Turn the camera off"
      close={off}
      says={
        phase === 'opening' ? (
          <Opening />
        ) : trouble ? (
          <p className="say">{trouble}</p>
        ) : missed && !signing ? (
          <>
            <p className="say">{missed === 'nothing' ? 'I couldn’t read that.' : missed.says}</p>
            <small>Sign it once more, or type it.</small>
          </>
        ) : (
          !reads && says && <p className="say">{signing ? says.signing : says.waiting}</p>
        )
      }
      acts={
        blind && (
          <button type="button" className="main" onClick={hands.done}>
            I’m done
          </button>
        )
      }
    />
  )
}
