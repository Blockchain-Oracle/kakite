// The one line for everything Kakite offers by itself: whose it is, why it's there, what it would do, and what to press.
import type { ReactNode } from 'react'

export function OfferRow({
  icon,
  isOwnIcon,
  why,
  says,
  isTheirs,
  isWide,
  goesIn,
  children,
}: {
  icon?: ReactNode
  /** It has its own shape already, so it isn't put on white. */ isOwnIcon?: boolean
  why?: string | undefined
  says: string
  /** Words for them to sign, not Kakite's own. */ isTheirs?: boolean
  isWide?: boolean
  /** How long it stays, shown as a line that gets shorter. Without it, it waits. */ goesIn?: number
  children?: ReactNode
}) {
  return (
    <div className="arrival" role="status" data-wide={isWide ? '' : undefined}>
      {icon && (
        <span className="arrival-logo" data-own={isOwnIcon ? '' : undefined}>
          {icon}
        </span>
      )}
      <span className="arrival-copy">
        {why && <small>{why}</small>}
        <b className={isTheirs ? 'mine' : undefined}>{says}</b>
      </span>
      {children}
      {goesIn !== undefined && <span className="arrival-time" style={{ animationDuration: `${goesIn}ms` }} />}
    </div>
  )
}
