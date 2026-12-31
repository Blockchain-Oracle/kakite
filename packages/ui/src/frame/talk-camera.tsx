// Your camera while you talk with somebody. It stays on, so nobody presses anything: you sign, and they hear it.
import { getHandFinder } from '@kakite/core/signing/hands'
import type { Talk } from '@kakite/core/talk/talk'
import { newHands } from '@kakite/core/talk/your-hands'
import { useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { showsThem } from '../data/link-talk.ts'
import { waysNow } from '../data/me.ts'
import { cameraNow, isUsedUp, lineServer, lookAtLeft, readFilm, useCamera, useLeft } from '../data/signing.ts'
import { Trace } from '../parts/trace.tsx'
import { useAudience } from '../data/audience.ts'
import { Movement } from '../parts/movement.tsx'
import { FirstTime, NoCamera, Says, Shown, UsedUp } from './signing.tsx'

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
  if (offFor === talk)
    return (
      <p className="orelse off">
        <button type="button" onClick={() => setOff(undefined)}>
          Turn the camera on
        </button>{' '}
        to sign to them
      </p>
    )
  if (!yes) return <FirstTime type={types} close={off} />
  if (isUsedUp(left)) return <UsedUp until={left?.until} type={types} close={off} />
  return <Watches talk={talk} type={types} off={off} says={says} />
}

const USUAL: SaysThere = { signing: 'Watching you sign', waiting: 'Just sign' }
function Watches({
  talk,
  type,
  off,
  says = USUAL,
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
  let usual = signing ? says.signing : says.waiting
  if (missed && !signing)
    usual =
      missed === 'nothing' ? (
        <>
          I couldn’t read that<small>Sign it once more, or type it</small>
        </>
      ) : (
        <>
          {missed.says}
          <small>Sign it once more, or type it</small>
        </>
      )
  const reads = isReading && !signing
  const hide = sharing && picture
  return (
    <>
      {hide ? (
        <div className="preview-hidden">
          <Movement turn={hands} />
          <span className="sr" role="status">
            {reads ? 'Reading your signs' : 'Camera on. Preview hidden while sharing.'}
          </span>
        </div>
      ) : (
        <div
          className="you-here"
          data-now={reads ? 'reading' : signing ? 'watching' : 'waiting'}
          data-empty={picture ? undefined : ''}
        >
          {picture && <Shown key={picture.tagName} picture={picture} />}
        </div>
      )}
      <button
        type="button"
        className="over stop"
        aria-label="Turn the camera off"
        title="Turn the camera off"
        onClick={off}
      >
        <X size={21} aria-hidden />
      </button>
      {(!hide || blind || help === 'two' || help === 'dark' || missed) && (
        <div className={reads ? 'watch reading' : 'watch'}>
          {reads && <Trace moves={hands.moves} />}
          <div role="status">
            {reads ? (
              <p className="say">Reading your signs</p>
            ) : (
              <Says now={help === 'no-hands' ? { ...turn, help: undefined } : turn} usual={usual} />
            )}
          </div>
        </div>
      )}
      {blind && (
        <div className="gap under">
          <button type="button" className="dark white" onClick={hands.done}>
            I’m done
          </button>
        </div>
      )}
      {help === 'two' && (
        <p className="orelse">
          <button type="button" onClick={() => hands.pick('left')}>
            The left one
          </button>{' '}
          or{' '}
          <button type="button" onClick={() => hands.pick('right')}>
            the right one
          </button>
        </p>
      )}
    </>
  )
}
