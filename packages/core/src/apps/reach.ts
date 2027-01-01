// What's possible with an app from here, right now. Screens, questions, rules and the AI ask this and nothing else (rules 22, 75, 76). Nobody asks "is this a Mac?".
import type { Ability } from '../deeds/index.ts'
import type { Now } from '../now/now.ts'

/** What happens inside an app. */
const INSIDE = ['write', 'look up', 'add', 'ring', 'press'] as const
type Inside = (typeof INSIDE)[number]
/** Something this device does by itself, or something that happens inside an app. */
export type What = Ability | Inside
export type AppRef = {
  id: string
  name: string
  installed?: boolean
  /** They're signed in there through a connection. `can`: what that service lets us do, because not all of them write. */
  connected?: { can: readonly Inside[] }
  /** Anybody could sign in there. What only a company can connect isn't this. */
  connectable?: { can: readonly Inside[] }
  /** Its page. */ site?: string
}
export type DeviceNow = {
  /** From the one list, what this device can do by itself. */ does: readonly Ability[]
  /** Other apps' boxes and buttons. */ presses: boolean
  /** It can't, and a Kakite for this very computer could. */ macWould: boolean
}
export type Reach =
  | { how: 'does'; way: 'here' | 'in-front' | 'connected' | 'on-screen' }
  /** They press it themselves. */
  | { how: 'link'; to: string }
  | { how: 'connect' }
  /** Words can always be taken along by hand. Nothing else can. */
  | { how: 'copies'; onTheMac?: true }
  | { how: 'no'; onTheMac?: true }

const isInside = (what: What): what is Inside => INSIDE.includes(what as Inside)

/** Looked at anew each time and never remembered: in front of you, connected, on your screen, Connect. */
export function reachOf(
  app: AppRef | undefined,
  what: What,
  { front, online }: Pick<Now, 'front' | 'online'>,
  { does, presses, macWould }: DeviceNow,
): Reach {
  const mac = macWould ? { onTheMac: true as const } : {}
  if (!isInside(what)) {
    if (does.includes(what)) return { how: 'does', way: 'here' }
    return what === 'open' && app?.site ? { how: 'link', to: app.site } : { how: 'no', ...mac }
  }
  if (!app) return { how: 'no' }
  if (presses && front !== 'unknown' && front.app === app.name) return { how: 'does', way: 'in-front' }
  if (online && app.connected?.can.includes(what)) return { how: 'does', way: 'connected' }
  if (presses && app.installed) return { how: 'does', way: 'on-screen' }
  if (online && !app.connected && app.connectable?.can.includes(what)) return { how: 'connect' }
  return { how: what === 'write' ? 'copies' : 'no', ...mac }
}
