// Whoever waits for them, one in front and the others under it. Who's in front stays there, whatever else is found meanwhile.

/** `moved`: they said “Next” there, so those come last. `away`: answered, or done some other way. */
export type Order = { front?: string | undefined; moved: readonly string[]; away: readonly string[] }
export const NO_ORDER: Order = { moved: [], away: [] }

/** All that still wait, the one in front first. `found`: in the order they should be answered. */
export function pileOf(found: readonly string[], { front, moved, away }: Order): string[] {
  const all = found.filter((one) => !away.includes(one)),
    isMoved = (one: string) => moved.includes(one),
    first = all.filter((one) => one === front)
  return [
    ...first,
    ...all.filter((one) => one !== front && !isMoved(one)),
    ...moved.filter((one) => one !== front && all.includes(one)),
  ]
}

const without = (all: readonly string[], one: string) => all.filter((its) => its !== one)
/** The one in front goes to the end. */
export const next = (order: Order, one: string): Order => ({
  ...order,
  front: undefined,
  moved: [...without(order.moved, one), one],
})
export const bring = (order: Order, one: string): Order => ({ ...order, front: one, moved: without(order.moved, one) })
export const putAway = (order: Order, one: string): Order => ({
  front: order.front === one ? undefined : order.front,
  moved: without(order.moved, one),
  away: [...without(order.away, one), one],
})
/** Taken back, so that's the one they want to see. */
export const takeBack = (order: Order, one: string): Order => bring({ ...order, away: without(order.away, one) }, one)
