// What waits for them, in order, and how many that is. Home, the badge and the notch count the same way.
// A stuck job and the cards it made are one decision, and a receipt nobody is sure about is never a second one.
import { isOver } from '../cards/card.ts'
import type { Job } from '../kept/job.ts'
import type { MyCard, Of } from '../kept/kept.ts'

type One = { id: string }
/** `F`: what they signed without a connection. `W`: what didn't get to us. Both are kept on their own device. */
export type Waiting<F extends One = One, W extends One = One> = One &
  (
    | { kind: 'cards'; group: string; card: MyCard; cards: MyCard[] }
    | { kind: 'job'; job: Job }
    | { kind: 'draft'; note: Of<'note'> }
    | { kind: 'film'; film: F }
    | { kind: 'wish'; wish: W }
  )

export function waitingForYou<F extends One, W extends One>(
  cards: readonly MyCard[],
  jobs: readonly Job[],
  drafts: readonly Of<'note'>[],
  films: readonly F[],
  wishes: readonly W[],
) {
  const items: Waiting<F, W>[] = [],
    occupied = new Set<string>()
  const groups = Map.groupBy(
    // With the words in a box in front of them, that box is what waits. Only when it went wrong does somebody have to look.
    cards.filter((card) => card.doubt || !(isOver(card) || (card.here?.inBox && card.stands === 'waiting'))),
    (card) => card.group ?? card.id,
  )
  for (const [group, together] of groups) {
    const card = together.find((one) => one.doubt) ?? together[0]!
    items.push({ id: card.id, kind: 'cards', card, cards: together, group })
    for (const id of [group, ...together.map((one) => one.id)]) occupied.add(id)
  }
  /** Each only once, whatever else it's part of. */
  function add<T extends One>(all: readonly T[], as: (one: T) => Waiting<F, W>) {
    for (const one of all) {
      if (occupied.has(one.id)) continue
      items.push(as(one))
      occupied.add(one.id)
    }
  }
  add(
    jobs.filter(({ stands }) => stands === 'stuck' || stands === 'asking'),
    (job) => ({ kind: 'job', id: job.id, job }),
  )
  const asks = items.map((item) => (item.kind === 'cards' ? item.group : item.id))
  add(wishes, (wish) => ({ kind: 'wish', id: wish.id, wish }))
  add(drafts, (note) => ({ kind: 'draft', id: note.id, note }))
  add(films, (film) => ({ kind: 'film', id: film.id, film }))
  return { items, asks, occupied, count: items.length }
}

/** The pile with this one in front. */
export function stackFrom<T extends Waiting>(items: readonly T[], id: string | undefined): T[] {
  if (!id) return []
  const at = items.findIndex(
    (item) => item.id === id || (item.kind === 'cards' && item.cards.some((card) => card.id === id)),
  )
  return at < 0 ? [] : [...items.slice(at), ...items.slice(0, at)]
}
