// What needs you: how many, in words, the next ones behind the one in front, and the small pile of them in the tray.
import { titleOf } from '@kakite/core/cards/says'
import type { Waiting as Any } from '@kakite/core/now/waiting'
import { Video } from 'lucide-react'
import type { KeptFilm } from '../../engine/kept/films.ts'
import { CardMark } from '../../moments/card-head.tsx'
import { JobMark, NoteMark } from '../../parts/saved-mark.tsx'
import { Go } from '../../parts/which-window.tsx'
import type { useWishes } from '../../use/wishes.ts'

export type Waiting = Any<KeptFilm, ReturnType<typeof useWishes>[number]>
const PILE = 3
const number = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

export function needs(items: Waiting[]) {
  const disputed = items.filter((item) => item.kind === 'cards' && item.cards.some((c) => c.doubt)).length
  const what =
    disputed === items.length
      ? 'your answer'
      : !disputed && items.every((item) => item.kind === 'cards')
        ? 'your yes'
        : 'you'
  return (number[items.length] ?? items.length) + (items.length === 1 ? ' thing needs ' : ' things need ') + what
}

function mark(item: Waiting) {
  switch (item.kind) {
    case 'cards':
      return <CardMark card={item.card} />
    case 'draft':
      return <NoteMark to={item.note.body.to} />
    case 'job':
      return <JobMark job={item.job} />
    case 'film':
      return <Video size={22} />
    case 'wish':
      return <NoteMark to={item.wish.note.body.to} />
  }
}
function label(item: Waiting) {
  switch (item.kind) {
    case 'cards':
      return titleOf(item.card)
    case 'draft':
      return item.note.body.to || item.note.words
    case 'job':
      return item.job.asked
    case 'film':
      return item.film.words || 'Something you signed'
    case 'wish':
      return item.wish.words
  }
}

// The back sheets are just handles. No duplicate editors, countdowns,
// signing targets or keyboard listeners are mounted under the front sheet.
export function Pile({ stack }: { stack: Waiting[] }) {
  const behind = stack.slice(1, PILE)
  return (
    <div className="paper-edges" data-count={behind.length}>
      {stack.length > PILE && (
        <Go className="another-pile" to={['home', stack[PILE]!.id]} replace>
          {stack.length - PILE} more
        </Go>
      )}
      {behind.toReversed().map((item) => (
        <Go key={item.id} className="paper-edge" to={['home', item.id]} replace>
          {mark(item)}
          <b dir="auto">{label(item)}</b>
        </Go>
      ))}
    </div>
  )
}

export function WaitingTab({ items }: { items: Waiting[] }) {
  return (
    <Go to={['home', items[0]!.id]} className="tray-middle" data-pile={items.length > 1}>
      <span aria-hidden className="waiting-faces">
        {items.slice(0, 2).map((item) => (
          <span key={item.id}>{mark(item)}</span>
        ))}
      </span>
      <b>{needs(items)}</b>
    </Go>
  )
}

/** What lies in front is this very thing, or the job it's part of. */
export const isOnIt = (item: Waiting, id: string | undefined) =>
  item.id === id || (item.kind === 'cards' && (item.group === id || item.cards.some((card) => card.id === id)))

/** While something else is in front. */
export const WaitsBeside = ({ items }: { items: Waiting[] }) => (
  <Go className="tray-item" data-stays="" to={['home', items[0]!.id]}>
    <b>{needs(items)}</b>
    <span className="tray-paper">
      {mark(items[0]!)}
      <span dir="auto">{label(items[0]!)}</span>
      <small className="tray-beside">{needs(items)}</small>
    </span>
  </Go>
)
