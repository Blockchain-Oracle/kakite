// "Shall I sign it?", for a call and for what plays. They can't hear that somebody is talking, so it waits for them.
// Not now is only about this one. "Never in Zoom" comes after it, for five seconds.
import { LIMIT } from '@kakite/core/offers'
import { Undo2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { OfferRow } from './offer-row.tsx'

type Stage = 'ask' | 'declined' | 'never'
export function MayISign({
  icon,
  isOwnIcon,
  name,
  why,
  says,
  yes,
  notNow,
  never,
}: {
  icon: ReactNode
  /** From the Mac, with its shape already. */ isOwnIcon: boolean
  /** Of the app or the page. */ name: string
  why: string
  says: string
  yes: () => void
  /** The line is over, and nothing was chosen for good. */ notNow: () => void
  never: () => void
}) {
  const [stage, setStage] = useState<Stage>('ask'),
    ends = useEffectEvent(() => (stage === 'never' ? never() : notNow()))
  useEffect(() => {
    if (stage === 'ask') return
    const timer = setTimeout(ends, LIMIT.declineMs)
    return () => clearTimeout(timer)
  }, [stage])
  if (stage === 'never')
    return (
      <OfferRow
        icon={icon}
        isOwnIcon={isOwnIcon}
        why="You can change it in You"
        says={`I won’t sign anything in ${name}.`}
        isWide
      >
        <button type="button" aria-label="Undo" onClick={notNow}>
          <Undo2 size={22} aria-hidden />
        </button>
      </OfferRow>
    )
  if (stage === 'declined')
    return (
      <OfferRow icon={icon} isOwnIcon={isOwnIcon} says="OK.">
        <button type="button" onClick={() => setStage('never')}>
          Never in {name}
        </button>
      </OfferRow>
    )
  return (
    <OfferRow icon={icon} isOwnIcon={isOwnIcon} why={why} says={says}>
      <button type="button" className="yes" onClick={yes}>
        Yes
      </button>
      <button type="button" onClick={() => setStage('declined')}>
        Not now
      </button>
    </OfferRow>
  )
}
