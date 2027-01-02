// A plain order. The rule only says what it is. If it can be done from here, `reachOf` knows.
import { reachOf } from '../../apps/reach.ts'
import type { ToDo } from '../../deeds/deed.ts'
import { Ability, type DeedName } from '../../deeds/index.ts'
import { isInBox, type Here, type Order, type Taker } from '../here.ts'
import { orderIn } from '../order-in.ts'
import { severalIn } from '../several-in.ts'

/** Something this device does. What's only kept, like a timer, can be done anywhere. */
const onDevice = (deed: string) => Ability.safeParse(deed).data

/** It's clear what they want. Also looked at once more when they've picked which one. */
export function toDo(it: ToDo, { apps, now, device }: Pick<Here, 'apps' | 'now' | 'device'>): Order {
  const ability = onDevice(it.deed),
    app = apps === 'unknown' ? undefined : apps.find(({ name }) => Object.values(it.with).includes(name)),
    reach = ability && reachOf(app, ability, now, device)
  if (!reach || reach.how === 'does') return { is: 'deed', it }
  const page = ability === 'open' && String(it.with.what).startsWith('https://') && String(it.with.what)
  return {
    is: 'not-here',
    it,
    ...(reach.how === 'link' ? { to: reach.to } : page && { to: page }),
    ...('onTheMac' in reach && { onTheMac: true }),
  }
}

/** With a poster in front of them, “Make it dark” is about the poster, and “Make the letters bigger” too. */
const LOOKS: ReadonlySet<DeedName> = new Set(['dark', 'look']),
  OF_THAT = /\b(?:it|this|that|these|the (?:letters?|words?|text))\b/i

export const order: Taker = ({ words }, here) => {
  const { apps, mine, people, at, zone, device } = here
  const can = (deed: DeedName) => {
    const ability = onDevice(deed)
    return !ability || device.does.includes(ability)
  }
  const its = {
      apps: apps === 'unknown' ? [] : apps.map(({ name }) => name),
      mine,
      people,
      now: at,
      zone,
      isInBox: isInBox(here),
      can,
    },
    isAboutThat = (deed: DeedName) => Boolean(here.file) && LOOKS.has(deed) && OF_THAT.test(words)
  const found = orderIn(words, its)
  if (!found) {
    const all = severalIn(words, its) ?? [],
      ways = all.map((one) => ({ words: one.words, way: toDo(one.found, here) }))
    // All of it, or somebody reads all of it.
    return all.length &&
      !all.some((one) => isAboutThat(one.found.deed)) &&
      ways.every(({ way }) => way.is === 'deed' || way.to)
      ? { is: 'several', all: ways }
      : undefined
  }
  if (isAboutThat(found.deed) || (here.letters && found.deed === 'answer')) return undefined
  const { which, ...it } = found
  if (!which) return toDo(it, here)
  // Which one they mean is only asked when something comes of it.
  const [one] = which.of,
    then = toDo({ ...it, with: { ...it.with, [which.key]: one!.is } }, here)
  return then.is === 'deed' || then.to ? { is: 'asks', it, which } : { ...then, it }
}
