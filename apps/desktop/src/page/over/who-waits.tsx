// Who waits for your yes, as small faces at the right of the shape: what you've put aside, and what you made earlier. A press brings that one back.
import type { MyCard } from '@kakite/core/kept/kept'
import { calledOn, names, titleOf } from '@kakite/core/cards/says'
import { AppMark } from '@kakite/ui/parts/app-mark'
import { Face } from '@kakite/ui/parts/face'
import { useWaits } from '@kakite/ui/frame/needs-you'

/** More than that, and it's a list. That's on Home. */
const MOST = 4

/** `not`: those hang there already. */
export function WhoWaits({ not, open }: { not: (string | undefined)[]; open: (path: string) => void }) {
  const { items } = useWaits(),
    cards = items
      .filter((one) => one.kind === 'cards')
      .filter(({ cards: its, group }) => !not.includes(group) && !its.some(({ id }) => not.includes(id)))
  if (!cards.length) return null
  return (
    <div className="who-waits">
      {cards.slice(0, MOST).map(({ id, card, cards: together }) => {
        const says = names(card) || titleOf(card)
        return (
          <button
            key={id}
            type="button"
            title={says}
            aria-label={`${says} waits for your yes`}
            onClick={() => open(`/home/${id}`)}
          >
            {together.length > 1 ? <span className="face">{together.length}</span> : <Who card={card} />}
          </button>
        )
      })}
    </div>
  )
}
const Who = ({ card }: { card: MyCard }) =>
  card.to[0] ? <Face name={calledOn(card.to[0])} /> : <AppMark small app={card.logo} name={card.app ?? ''} />
