// Who sits at the table, from the left to the right. The talk knows the voices. Where somebody sits, only people know.
import { newStore } from '@kakite/core/store'
import { namesSaid, type Seat } from '@kakite/core/talk/round'
import { SAY } from '@kakite/core/talk/steer'
import type { Talk, TalkNow, Theirs } from '@kakite/core/talk/talk'
import type { Engine } from './engine.ts'

type Table = {
  talk: Talk
  /** They're saying their names, one after the other. What was said before that isn't one. */ from?: number | undefined
  /** Somebody typed it. Nobody knows the voice yet. */ typed: readonly string[]
  /** What's been put in order, by voice or by name. */ order: readonly (number | string)[]
  /** Who left, and when. Heard once more, and they're back. */ gone: readonly { who: number | string; at: number }[]
}

export const noTable = (talk: Talk): Table => ({ talk, typed: [], order: [], gone: [] })
export const isSeated = ({ name, id }: Seat) => id ?? name!
/** Everybody, in the order they sit. */
export function seatsOf(
  { from, typed, order, gone }: Table,
  { people, lines }: Pick<TalkNow, 'people' | 'lines'>,
): Seat[] {
  const said = from === undefined ? [] : namesSaid(since(lines, from), people),
    known =
      people.length > 1 || said.length || typed.length || people.some(({ name, isMe }) => name && !isMe)
        ? people.filter(({ isMe }) => !isMe)
        : [],
    all: Seat[] = [
      ...said,
      ...known
        .filter(({ id }) => !said.some((one) => one.id === id))
        .map(({ id, name }) => ({ id, ...(name && { name }) })),
    ]
  all.push(...typed.filter((name) => !all.some((one) => one.name === name)).map((name) => ({ name })))
  const at = (one: Seat) => {
    const is = order.findIndex((it) => it === one.id || it === one.name)
    return is < 0 ? order.length : is
  }
  return all
    .map((one, i) => ({ one, i }))
    .toSorted((a, b) => at(a.one) - at(b.one) || a.i - b.i)
    .map(({ one }) => {
      const left = gone.find(({ who }) => who === one.id || who === one.name),
        isBack = left && lines.some((its) => its.by === 'them' && its.voice === one.id && its.at > left.at)
      return left && !isBack ? { ...one, isGone: true } : one
    })
}
const since = (lines: readonly { by: string; at: number }[], from: number) =>
  lines.filter((one): one is Theirs => one.by === 'them' && one.at >= from)

export function newTable(engine: Engine) {
  const table = newStore<Table | undefined>(undefined)
  engine.me.whenLeft(() => table.set(undefined))
  const tableOf = (talk: Talk): Table => {
    const now = table.now()
    return now?.talk === talk ? now : noTable(talk)
  }
  const change = (talk: Talk, to: Partial<Table>) => table.set({ ...tableOf(talk), ...to })

  /** The voice asks for everybody's name. */
  function asksForNames(talk: Talk) {
    change(talk, { from: Date.now() })
    talk.say(SAY.round)
  }
  /** A voice and the name that was said in it belong together from then on. */
  function takesNames(talk: Talk, { lines, people }: Pick<TalkNow, 'lines' | 'people'>) {
    const { from } = tableOf(talk)
    if (from === undefined) return
    for (const { name, id } of namesSaid(since(lines, from), people)) {
      const person = people.find((one) => one.id === id)
      if (person && !person.name && name) talk.name(person.id, { name })
    }
  }
  function thatsEverybody(talk: Talk) {
    // The order they said it in is the order they sit in, also when somebody talks later whose voice wasn't known then.
    change(talk, {
      order: seatsOf(tableOf(talk), talk.now).map(isSeated),
      typed: seatsOf(tableOf(talk), talk.now)
        .filter(({ id }) => id === undefined)
        .map(({ name }) => name!),
      from: undefined,
    })
  }
  const typesName = (talk: Talk, name: string) => {
    const { typed } = tableOf(talk)
    if (!typed.includes(name)) change(talk, { typed: [...typed, name] })
  }
  function isNow(talk: Talk, seat: Seat, name: string) {
    const { typed, order } = tableOf(talk)
    // A name that was only typed has found its voice.
    change(talk, {
      typed: typed.filter((one) => one !== name && one !== seat.name),
      order: order.map((one) => (one === seat.name ? name : one)),
    })
    if (seat.id === undefined) typesName(talk, name)
    else talk.name(seat.id, { name })
  }
  /** `by`: so many places to the right. */
  function sitsFurther(talk: Talk, seat: Seat, by: number) {
    const order = seatsOf(tableOf(talk), talk.now).map(isSeated),
      was = order.indexOf(isSeated(seat)),
      to = Math.max(0, Math.min(order.length - 1, was + by))
    order.splice(to, 0, ...order.splice(was, 1))
    change(talk, { order })
  }

  /** They keep their place. */
  function leaves(talk: Talk, seat: Seat, is: boolean) {
    const gone = tableOf(talk).gone.filter(({ who }) => who !== seat.id && who !== seat.name)
    change(talk, { gone: is ? [...gone, { who: isSeated(seat), at: Date.now() }] : gone })
  }

  return { table, leaves, asksForNames, takesNames, thatsEverybody, typesName, isNow, sitsFurther }
}
