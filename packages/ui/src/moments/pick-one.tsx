// One question with a few things to pick from: which Dad, which letter. The bin is there when there's something of theirs to throw away.
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '../parts/button.tsx'
import { Tiles, type Tile } from '../parts/pick.tsx'

export function PickOne({
  asks,
  face,
  why,
  said,
  of,
  foot,
  isNew,
  isBusy = false,
  pick,
  drop,
}: {
  asks: string
  /** Somebody it's about. */ face?: ReactNode
  why?: string | false | undefined
  /** What they wanted, in their own words. */ said?: string
  of: readonly Tile[]
  foot?: ReactNode
  /** None of these has to be it. */ isNew?: boolean
  isBusy?: boolean
  pick: (id: string) => void
  drop: () => void
}) {
  return (
    <section className="which-one" aria-busy={isBusy} data-new={isNew || undefined}>
      <header>
        {face}
        <h2 dir="auto">{asks}</h2>
        {why && <p>{why}</p>}
      </header>
      {said && (
        <p className="asked-for" dir="auto">
          {said}
        </p>
      )}
      <Tiles of={of} pick={(id) => !isBusy && pick(id)} />
      <div className="ends">
        {foot || <span />}
        <Button look="round" aria-label="Throw it away" title="Throw it away" disabled={isBusy} onClick={drop}>
          <Trash2 size={21} aria-hidden />
        </Button>
      </div>
    </section>
  )
}
