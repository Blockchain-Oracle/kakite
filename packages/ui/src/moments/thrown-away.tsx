// A card that lies in the bin. It stands there a moment longer, with the way back where the bin was.
import { calledOn, thrownAway } from '@kakite/core/cards/says'
import { everybodyIn } from '@kakite/core/cards/together'
import type { MyCard } from '@kakite/core/kept/kept'
import { Faces } from '../parts/faces.tsx'
import { usePasses } from '../use/passes.ts'
import { CardHead, State, Undo } from './card-head.tsx'
import { UNDO_MS } from './line.tsx'

export function ThrownAway({
  cards,
  back,
  over,
}: {
  /** Several that went together come back together. */ cards: readonly MyCard[]
  back: () => void
  over: () => void
}) {
  const card = cards[0]!,
    isSame = cards.every(({ words }) => words === card.words)
  usePasses(UNDO_MS, over)
  return (
    <article className="letter approval" data-single data-thrown>
      {cards.length > 1 ? (
        <div className="who" data-checking>
          <Faces names={cards.map(({ to }) => (to[0] ? calledOn(to[0]) : ''))} />
          <span>
            <b>{everybodyIn(cards)}</b>
          </span>
          <State status="Thrown away" />
        </div>
      ) : (
        <CardHead card={card} status={thrownAway(card)} />
      )}
      <div className="approval-copy">
        <p className="exact" dir="auto">
          {isSame && card.words}
        </p>
      </div>
      <div className="gap approval-actions">
        <Undo back={back} />
      </div>
    </article>
  )
}
