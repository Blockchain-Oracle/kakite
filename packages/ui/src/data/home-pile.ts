// Home and its badge count decisions. A stuck job and the cards it made
// are one decision. Never turn a receipt with an unresolved doubt into a second item.
import { isOver } from '@kakite/core/cards'
import type { Job } from '@kakite/core/jobs'
import type { KeptFilm } from '../engine/kept/films.ts'
import type { MyCard, Of } from '@kakite/core/kept/kept'
import type { useWishes } from '../use/wishes.ts'

type Wish = ReturnType<typeof useWishes>[number]
export type Waiting = { id: string } & (
  | { kind: 'cards'; group: string; card: MyCard; cards: MyCard[] }
  | { kind: 'job'; job: Job }
  | { kind: 'draft'; note: Of<'note'> }
  | { kind: 'film'; film: KeptFilm }
  | { kind: 'wish'; wish: Wish }
)

export function waitingForYou(cards: MyCard[], jobs: Job[], drafts: Of<'note'>[], films: KeptFilm[], wishes: Wish[]) {
  const groups = Map.groupBy(
    cards.filter((card) => card.doubt || !isOver(card)),
    (card) => card.group ?? card.id,
  )
  const items: Waiting[] = []
  const occupied = new Set<string>()
  for (const [group, together] of groups) {
    const card = together.find((one) => one.doubt) ?? together[0]!
    items.push({ id: card.id, kind: 'cards', card, cards: together, group })
    occupied.add(group)
    for (const item of together) occupied.add(item.id)
  }
  for (const job of jobs) {
    if (occupied.has(job.id) || (job.stands !== 'stuck' && job.stands !== 'asking')) continue
    items.push({ kind: 'job', id: job.id, job })
    occupied.add(job.id)
  }
  const asks = items.map((item) => (item.kind === 'cards' ? item.group : item.id))
  for (const wish of wishes)
    if (!occupied.has(wish.id)) {
      items.push({ kind: 'wish', id: wish.id, wish })
      occupied.add(wish.id)
    }
  for (const note of drafts)
    if (!occupied.has(note.id)) {
      items.push({ kind: 'draft', id: note.id, note })
      occupied.add(note.id)
    }
  for (const film of films)
    if (!occupied.has(film.id)) {
      items.push({ kind: 'film', id: film.id, film })
      occupied.add(film.id)
    }
  return { items, asks, occupied, count: items.length }
}

export function stackFrom(items: Waiting[], id: string | undefined) {
  if (!id) return []
  const at = items.findIndex(
    (item) => item.id === id || (item.kind === 'cards' && item.cards.some((card) => card.id === id)),
  )
  return at < 0 ? [] : [...items.slice(at), ...items.slice(0, at)]
}
