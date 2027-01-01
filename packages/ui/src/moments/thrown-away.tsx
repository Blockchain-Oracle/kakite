// A card that lies in the bin. It stands there a moment longer, with the way back where the bin was.
import { thrownAway } from '@kakite/core/cards/says'
import type { MyCard } from '@kakite/core/kept/kept'
import { usePasses } from '../use/passes.ts'
import { CardHead, Undo } from './card-head.tsx'
import { UNDO_MS } from './line.tsx'

export function ThrownAway({ card, back, over }: { card: MyCard; back: () => void; over: () => void }) {
  usePasses(UNDO_MS, over)
  return (
    <article className="letter approval" data-single data-thrown>
      <CardHead card={card} status={thrownAway(card)} />
      <div className="approval-copy">
        <p className="exact" dir="auto">
          {card.words}
        </p>
      </div>
      <div className="gap approval-actions">
        <Undo back={back} />
      </div>
    </article>
  )
}
