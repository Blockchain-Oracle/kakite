// A plain order. The rule only says what it is. If it can be done from here, `reachOf` knows.
import { reachOf } from '../../apps/reach.ts'
import type { ToDo } from '../../deeds/deed.ts'
import { Ability, type DeedName } from '../../deeds/index.ts'
import type { Here, Taken, Taker } from '../here.ts'
import { orderIn } from '../order-in.ts'

/** Something this device does. What's only kept, like a timer, can be done anywhere. */
const onDevice = (deed: string) => Ability.safeParse(deed).data

/** It's clear what they want. Also looked at once more when they've picked which one. */
export function toDo(it: ToDo, { apps, now, device }: Pick<Here, 'apps' | 'now' | 'device'>): Taken {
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
  const { apps, mine, at, zone, now, device } = here
  const can = (deed: DeedName) => {
    const ability = onDevice(deed)
    return !ability || device.does.includes(ability)
  }
  const found = orderIn(words, {
    apps: apps === 'unknown' ? [] : apps.map(({ name }) => name),
    mine,
    now: at,
    zone,
    isInBox: now.front !== 'unknown' && now.front.box === 'text',
    can,
  })
  if (!found || (here.file && LOOKS.has(found.deed) && OF_THAT.test(words))) return undefined
  const { which, ...it } = found
  if (!which) return toDo(it, here)
  // Which one they mean is only asked when something comes of it.
  const [one] = which.of,
    then = toDo({ ...it, with: { ...it.with, [which.key]: one!.is } }, here)
  return then.is === 'deed' || ('to' in then && then.to) ? { is: 'asks', it, which } : { ...then, it }
}
