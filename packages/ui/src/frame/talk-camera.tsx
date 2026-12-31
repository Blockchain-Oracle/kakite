// Your camera while you talk with somebody. It stays on, so nobody presses anything: you sign, and they hear it.
import { getHandFinder } from '@kakite/core/signing/hands'
import type { Talk } from '@kakite/core/talk/talk'
import { newHands } from '@kakite/core/talk/your-hands'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { showsThem } from '../data/link-talk.ts'
import { askForYes } from '../data/camera-yes.ts'
import { waysNow } from '../data/me.ts'
import { cameraNow, isUsedUp, lineServer, lookAtLeft, readFilm, useCamera, useLeft } from '../data/signing.ts'
import { useAudience } from '../data/audience.ts'
import { UsedUp } from './signing/before.tsx'
import { CameraFrame } from './signing/frame.tsx'
import { NoCamera, Opening, seesNothing, troubleIn } from './signing/trouble.tsx'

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
  const { yes } = useCamera(),
    left = useLeft(),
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
            if (!yes) askForYes({ no: off, type: types })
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
  const client = useQueryClient(),
    { sharing } = useAudience()
  const [hands] = useState(() => {
    const { id, hand } = cameraNow()
    return newHands({
      talk,
      server: lineServer(client),
      signer: waysNow(client).signer,
      camera: id,
      hand,
      readFilm: (clip) => readFilm(client, clip, { careful: false }),
    })
  })
  useEffect(() => {
    hands.begin()
    return () => {
      hands.close()
      void lookAtLeft(client)
    }
  }, [client, hands])
  const { turn, isReading, missed } = useSyncExternalStore(hands.listen, () => hands.now),
    { phase, picture, track, help, blind, signing } = turn
  useEffect(() => {
    showsThem(talk, track, picture instanceof HTMLCanvasElement && picture.dataset.turned !== undefined)
    return () => showsThem(talk, undefined, false)
  }, [talk, track, picture])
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
