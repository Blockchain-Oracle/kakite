// Who's talking. One model hears where a voice ends and another begins, but only within ten seconds. Another says how alike two voices are.
// This puts them together into people who stay the same for the whole talk. It's only counting, so a tap that says "that wasn't Dami" redoes all of it.
// Nothing here is kept: it's gone with the talk. How well it does was measured: context/plan/23-more-than-one-person.md.
import { WHO } from './numbers.ts'

/** Ten seconds of sound, looked at. `voices`: for each moment, which of its own three voices talk, as a number from 0 to 6. */
export type VoiceLook = {
  /** On the page's own clock. */ end: number
  voices: Uint8Array
  prints: readonly ({ seconds: number; is: Float32Array } | undefined)[]
}
type Someone = {
  id: number
  /** Their voice, as far as it was heard. */ sum?: Float32Array
  is?: Float32Array
  /** Times it was learned from. */ times: number
  /** Certain that it's nobody else who's here. */ isKnown: boolean
  /** Somebody said who it is, so it's never taken for another one by itself. */ isTold?: boolean
  lastAt: number
}
type Heard = { ticks: number[]; is: Float32Array; seconds: number; id: number }
export type Stretch = { /** Nothing: somebody, and it isn't clear who. */ id?: number; from: number; to: number }

const VOICES_IN: readonly (readonly number[])[] = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2]],
  THREE = [0, 1, 2] as const
const alike = (a: Float32Array, b: Float32Array) => {
  let sum = 0
  for (let i = 0; i < a.length; i += 1) sum += a[i]! * b[i]!
  return sum
}
const plus = (a: Float32Array | undefined, b: Float32Array, times: number) => {
  const sum = a ? Float32Array.from(a) : new Float32Array(b.length)
  for (let i = 0; i < b.length; i += 1) sum[i]! += b[i]! * times
  return sum
}
const asOne = (a: Float32Array) => {
  const long = Math.sqrt(alike(a, a)) || 1
  return a.map((one) => one / long)
}
/** Two of them, about as much as each other. */
const NOBODY = -1
const tickOf = (at: number) => Math.floor(at / WHO.tickMs)

export function newWho() {
  let people: Someone[] = [],
    ids = 0,
    lastEnd = 0
  /** Who talked in each tenth of a second. */
  const ticks = new Map<number, number[]>(),
    /** Somebody said whose these are, about this sentence. */ pinned = new Map<number, string>()
  let heard: Heard[] = []
  /** Who turned out to be who. */
  const became = new Map<number, number>()
  const find = (id: number) => people.find((one) => one.id === id)
  const learn = (one: Someone, print: Float32Array, seconds: number) => {
    one.sum = plus(one.sum, print, seconds)
    one.is = asOne(one.sum)
    one.times += 1
  }
  /** These two are one. */
  function join(keeps: Someone, goes: Someone) {
    if (goes.sum) {
      keeps.sum = plus(keeps.sum, goes.sum, 1)
      keeps.is = asOne(keeps.sum)
      keeps.times += goes.times
    }
    keeps.lastAt = Math.max(keeps.lastAt, goes.lastAt)
    keeps.isKnown ||= goes.isKnown
    keeps.isTold ||= goes.isTold
    became.set(goes.id, keeps.id)
    for (const [at, who] of ticks)
      if (who.includes(goes.id)) ticks.set(at, [...new Set(who.map((id) => (id === goes.id ? keeps.id : id)))])
    for (const one of heard) if (one.id === goes.id) one.id = keeps.id
    people = people.filter((one) => one !== goes)
  }

  /** What it gives back: who each of the three voices is. */
  function look({ end, voices, prints }: VoiceLook): (number | undefined)[] {
    const step = WHO.windowMs / voices.length,
      from = end - WHO.windowMs,
      isNew = Math.max(lastEnd, from)
    lastEnd = end
    /** What the looks before this one called these voices. */
    const before = THREE.map(() => new Map<number, number>()),
      long = [0, 0, 0],
      newly: Set<number>[] = [new Set(), new Set(), new Set()],
      seen = new Map<number, number[]>()
    voices.forEach((which, i) => {
      const at = from + i * step,
        tick = tickOf(at),
        was = ticks.get(tick),
        counts = seen.get(tick) ?? [0, 0, 0]
      seen.set(tick, counts)
      for (const one of VOICES_IN[which] ?? []) {
        long[one]! += 1
        counts[one]! += 1
        if (at > isNew) newly[one]!.add(tick)
        for (const id of was ?? []) before[one]!.set(id, (before[one]!.get(id) ?? 0) + 1)
      }
    })
    const mine: (Someone | undefined)[] = [undefined, undefined, undefined],
      isTaken = (one: Someone) => mine.includes(one)

    // Voices that are known: as alike as they can be, and called the same a moment ago.
    const pairs = THREE.flatMap((voice) =>
      long[voice]
        ? people.map((one) => {
            const print = prints[voice],
              near = print && one.is ? alike(print.is, one.is) : 0,
              held = (before[voice]!.get(one.id) ?? 0) / long[voice]!
            return { voice, one, near, held, worth: near + WHO.holds * held }
          })
        : [],
    ).toSorted((a, b) => b.worth - a.worth)
    for (const { voice, one, near, held, worth } of pairs) {
      if (mine[voice] || isTaken(one)) continue
      const print = prints[voice]
      if (
        one.isKnown
          ? print && one.is
            ? near >= WHO.same + (print.seconds < WHO.sureS ? WHO.shy : 0) || (held > 0.5 && near > WHO.stays)
            : held > 0.6
          : held > 0.5
      ) {
        const next = Math.max(
          -1,
          ...pairs
            .filter((its) => its.voice === voice && its.one !== one && its.one.isKnown && !isTaken(its.one))
            .map((its) => its.worth),
        )
        if (one.isKnown && worth - next < WHO.margin) continue
        mine[voice] = one
      }
    }
    for (const voice of THREE) {
      if (!long[voice]) continue
      // A voice nobody knows yet is somebody all the same, and stays the same somebody.
      const one = (mine[voice] ??= (() => {
          const its: Someone = { id: ++ids, times: 0, isKnown: false, lastAt: end }
          people.push(its)
          return its
        })()),
        print = prints[voice]
      if (newly[voice]!.size) one.lastAt = end
      if (!print) continue
      if (one.isKnown) {
        if (print.seconds >= WHO.learnsS && newly[voice]!.size && (!one.is || alike(print.is, one.is) > WHO.learns))
          learn(one, print.is, print.seconds)
        continue
      }
      const nearest = people
        .filter((its) => its.is && its.isKnown && !isTaken(its))
        .map((its) => ({ its, near: alike(print.is, its.is!) }))
        .toSorted((a, b) => b.near - a.near)
      const [best, next] = nearest,
        need = WHO.same + (print.seconds < WHO.sureS ? WHO.shy : 0)
      if (best && best.near >= need && best.near - (next?.near ?? -1) >= WHO.margin) {
        mine[voice] = best.its
        join(best.its, one)
      } else if (
        print.seconds >= WHO.newS &&
        (best?.near ?? -1) <= WHO.apart &&
        people.every((its) => !its.isKnown || !its.is || !isTaken(its) || alike(print.is, its.is) <= WHO.apart)
      ) {
        one.isKnown = true
        learn(one, print.is, print.seconds)
      }
    }
    // Two that turned out to be one.
    const known = people.filter((one) => one.isKnown && one.is)
    for (const [i, a] of known.entries())
      for (const b of known.slice(i + 1))
        if (
          people.includes(a) &&
          people.includes(b) &&
          !(a.isTold && b.isTold) &&
          alike(a.is!, b.is!) > WHO.oneAndTheSame
        ) {
          join(a, b)
          for (const voice of THREE) if (mine[voice] === b) mine[voice] = a
        }
    // Whoever was only ever a noise isn't looked for any more.
    people = people.filter((one) => one.isKnown || end - one.lastAt < WHO.windowMs)

    // What the last seconds were called is put right as more is heard.
    for (const [tick, counts] of seen) {
      if (pinned.has(tick) || (ticks.has(tick) && tick * WHO.tickMs < end - WHO.changesMs)) continue
      ticks.set(tick, [
        ...new Set(THREE.filter((voice) => counts[voice]! >= WHO.leastInTick).map((voice) => mine[voice]!.id)),
      ])
    }
    for (const voice of THREE) {
      const print = prints[voice],
        one = mine[voice]
      if (print && one && newly[voice]!.size)
        heard.push({ ticks: [...newly[voice]!], is: print.is, seconds: print.seconds, id: one.id })
    }
    if (heard.length > WHO.keepsLooks) heard = heard.slice(-WHO.keepsLooks)
    return mine.map((one) => one?.id)
  }

  /** Somebody said who's who, so everything that was heard is looked at again. */
  function again() {
    for (const one of people) {
      const its = heard.filter(({ id, seconds }) => id === one.id && seconds >= WHO.learnsS)
      if (!one.isKnown || !its.length) continue
      one.sum = its.reduce<Float32Array | undefined>((sum, { is, seconds }) => plus(sum, is, seconds), undefined)!
      one.is = asOne(one.sum)
      one.times = its.length
    }
    const known = people.filter((one) => one.is)
    for (const one of heard) {
      if (one.ticks.some((tick) => pinned.has(tick))) continue
      const [best, next] = known
        .map((its) => ({ its, near: alike(one.is, its.is!) }))
        .toSorted((a, b) => b.near - a.near)
      if (!best || best.its.id === one.id || best.near < WHO.same || best.near - (next?.near ?? -1) < WHO.margin)
        continue
      for (const tick of one.ticks) {
        const who = ticks.get(tick)
        if (who) ticks.set(tick, [...new Set(who.map((id) => (id === one.id ? best.its.id : id)))])
      }
      one.id = best.its.id
    }
  }

  const isShown = (id: number) => {
    const one = find(id)
    return Boolean(one?.isKnown && (one.isTold || one.times >= WHO.shownAfter))
  }
  /** Whoever talked most in it, whether they're certain or not. */
  function mostIn(from: number, to: number): number | undefined {
    const counts = new Map<number, number>()
    for (let tick = tickOf(from); tick <= tickOf(to); tick += 1)
      for (const id of ticks.get(tick) ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
    const [first, second] = [...counts].toSorted((a, b) => b[1] - a[1])
    return first && (first[1] > (second?.[1] ?? 0) * WHO.mostly ? first[0] : NOBODY)
  }
  /** One after the other, small gaps closed, and what's too short for a turn left out. */
  function stretches(from: number, to: number): Stretch[] {
    const all: { id: number; from: number; to: number }[] = []
    for (let tick = tickOf(from); tick <= tickOf(to); tick += 1) {
      const [id] = ticks.get(tick) ?? [],
        last = all.at(-1),
        at = tick * WHO.tickMs
      if (id === undefined) continue
      if (last?.id === id && at - last.to <= WHO.gapMs) last.to = at + WHO.tickMs
      else all.push({ id, from: at, to: at + WHO.tickMs })
    }
    const long = all.filter((one) => one.to - one.from >= WHO.leastTurnMs),
      joined: typeof all = []
    for (const one of long) {
      const last = joined.at(-1)
      if (last?.id === one.id) last.to = one.to
      else joined.push({ ...one })
    }
    return joined.map(({ id, ...rest }) => ({ ...rest, ...(isShown(id) && { id }) }))
  }

  return {
    look,
    /** Somebody said who this is. */
    told(id: number) {
      const one = find(id)
      if (one) one.isTold = true
    },
    /** Two voices can turn out to be one person's. This is who it is by now. */
    now(id: number) {
      let is = id
      while (became.has(is)) is = became.get(is)!
      return is
    },
    /** How far it has heard. */
    get upTo() {
      return lastEnd
    },
    /** Everybody who's certain, in the order they first talked. */
    get people() {
      return people.filter(({ id }) => isShown(id)).map(({ id }) => id)
    },
    /** Whoever talked most in it. Nothing: nobody did, as far as it knows. */
    at(from: number, to: number): { id?: number } | undefined {
      const id = mostIn(from, to)
      return id === undefined ? undefined : isShown(id) ? { id } : {}
    },
    /** The voice that talked most in it, also when nobody knows yet whose it is. */
    voice(from: number, to: number) {
      const id = mostIn(from, to)
      return id === NOBODY ? undefined : id
    },
    stretches,
    /** For how long more than one of them talked at once. */
    together(from: number, to: number) {
      let count = 0
      for (let tick = tickOf(from); tick <= tickOf(to); tick += 1) if ((ticks.get(tick)?.length ?? 0) > 1) count += 1
      return count * WHO.tickMs
    },
    /** Said by somebody who was there. `id` is nothing for somebody new, and `line` is the sentence they mean: what they said about another one stays. */
    was(line: string, from: number, to: number, id: number | undefined) {
      const one = (id === undefined ? undefined : find(id)) ?? {
        id: ++ids,
        times: WHO.shownAfter,
        isKnown: true,
        isTold: true,
        lastAt: to,
      }
      one.isTold = true
      if (!people.includes(one)) people.push(one)
      const wrong = mostIn(from, to),
        mine = new Set<number>()
      // Where two talked at once, nobody can say whose sound it is. So nothing is learned from it, and only the sentence gets the name.
      for (let tick = tickOf(from); tick <= tickOf(to); tick += 1) {
        if (ticks.get(tick)?.length !== 1 || (pinned.get(tick) ?? line) !== line) continue
        mine.add(tick)
        if (ticks.get(tick)![0] === wrong) {
          ticks.set(tick, [one.id])
          pinned.set(tick, line)
        }
      }
      if (wrong !== NOBODY)
        for (const its of heard)
          if (its.id === wrong && its.ticks.filter((tick) => mine.has(tick)).length * 2 > its.ticks.length)
            its.id = one.id
      again()
      return one.id
    },
    /** Two names for one person. */
    same(keeps: number, goes: number) {
      const [a, b] = [find(keeps), find(goes)]
      if (a && b && a !== b) {
        join(a, b)
        again()
      }
    },
  }
}
