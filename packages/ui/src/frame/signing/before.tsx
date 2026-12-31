// Before there's a camera: did they say yes to it, and is there any signing left.
import { USED_UP_SAYS } from '@kakite/core/signing/own'
import { useEffect, useEffectEvent } from 'react'
import { askForYes } from '../../data/camera-yes.ts'
import { Reply } from '../../parts/reply.tsx'
import { whenAgain } from '../../parts/when.ts'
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

/** Nobody signs before their yes. The page of the first visit asks for it, and then their picture is there. */
export function NoYet({ type, close }: { type: () => void; close: () => void }) {
  const ask = useEffectEvent(() => askForYes({ no: close, type }))
  useEffect(() => ask(), [])
  return null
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
