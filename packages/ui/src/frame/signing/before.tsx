// Before there's a camera: may it, and is there any signing left.
import { CAMERA_SAYS, USED_UP_SAYS } from '@kakite/core/signing/own'
import { useEffect, useEffectEvent, useState } from 'react'
import { setCamera } from '../../data/signing.ts'
import { Reply } from '../../parts/reply.tsx'
import { whenAgain } from '../../parts/when.ts'
import { AllOfIt } from '../all-of-it.tsx'
import { OwnSays } from '../signer.tsx'

/** Before there's a camera, Escape goes back too. */
function useEscape(back: () => void) {
  const pressed = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    press.preventDefault()
    back()
  })
  useEffect(() => {
    const keys = (press: KeyboardEvent) => pressed(press)
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [])
}

const SEE_YOU = 'I need your camera to see you sign.',
  [WHO_READS, WHICH_SIGNS] = CAMERA_SAYS
export function FirstTime({ type, close }: { type: () => void; close: () => void }) {
  const [all, setAll] = useState(false)
  // What it opened closes first, by itself.
  useEscape(() => {
    if (!all) close()
  })
  return (
    <Reply
      done={close}
      more={
        <>
          <p className="fine">
            {WHO_READS}{' '}
            <button type="button" className="link" onClick={() => setAll(true)}>
              All of it
            </button>
          </p>
          <p className="fine">{WHICH_SIGNS}</p>
          <div className="gap">
            <button type="button" className="dark white" onClick={() => setCamera({ yes: true })}>
              Use my camera
            </button>
            <button type="button" className="dark" onClick={type}>
              I’d rather type
            </button>
          </div>
          <AllOfIt open={all} close={() => setAll(false)} />
        </>
      }
    >
      <OwnSays words={[SEE_YOU, ...CAMERA_SAYS].join('\n')} />
      {SEE_YOU}
    </Reply>
  )
}

export function UsedUp({ until, type, close }: { until: string | undefined; type: () => void; close: () => void }) {
  useEscape(close)
  return (
    <Reply
      done={close}
      more={
        <>
          <p className="fine">Typing still does everything.</p>
          <div className="gap">
            <button type="button" className="dark white" onClick={type}>
              Type
            </button>
          </div>
        </>
      }
    >
      {until ? `No more signing until ${whenAgain(until)}.` : 'No more signing for now.'}
      <OwnSays words={USED_UP_SAYS} />
    </Reply>
  )
}
