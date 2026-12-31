// A signal is never permission to open a camera, listen or act. The only
// result of a decision is a single question to present on this device.
export const ORDER = ['call', 'speech', 'due', 'finished', 'screen', 'app', 'typing'] as const
export type Reason = (typeof ORDER)[number]
type Hint = Extract<Reason, 'finished' | 'screen' | 'app' | 'typing'>
export type Offer = { kind: Reason; app?: string }
export type Conditions = {
  busy?: boolean
  quiet?: boolean
  protected?: boolean
  focused?: boolean
  writing?: boolean
  suggestions: boolean
}
export const LIMIT = { perDay: 3, ignored: 3, learned: 5, hintMs: 8_000, settleMs: 1_500, declineMs: 5_000 }
type Tally = { ignored: number; used: number; off: boolean }
export type History = { day: string; shown: number; apps: string[]; muted: string[]; hints: Record<Hint, Tally> }
const fresh = (): Tally => ({ ignored: 0, used: 0, off: false })
export const emptyHistory = (day: string): History => ({
  day,
  shown: 0,
  apps: [],
  muted: [],
  hints: { finished: fresh(), screen: fresh(), app: fresh(), typing: fresh() },
})
export const newDay = (past: History, day: string): History => (past.day === day ? past : { ...past, day, shown: 0 })
export const isHint = (kind: Reason): kind is Hint =>
  kind === 'finished' || kind === 'screen' || kind === 'app' || kind === 'typing'
export function enabled(past: History, kind: Hint) {
  const count = past.hints[kind]
  return !count.off && count.ignored < LIMIT.ignored && (kind !== 'typing' || count.used < LIMIT.learned)
}
export function decide<T extends Offer>(events: readonly T[], now: Conditions, past: History): T | undefined {
  if (now.busy || now.protected || now.focused) return
  for (const kind of ORDER) {
    const match = events.find(
      (one) =>
        one.kind === kind &&
        (kind !== 'app' || Boolean(one.app && !past.apps.includes(one.app) && !past.muted.includes(one.app))),
    )
    if (!match) continue
    if (now.quiet && kind !== 'call') continue
    if (now.writing && kind !== 'typing') continue
    if (isHint(kind) && (!now.suggestions || past.shown >= LIMIT.perDay || !enabled(past, kind))) continue
    return match
  }
}
export type Outcome = 'shown' | 'used' | 'never' | 'resume'
export function record(past: History, event: Offer, what: Outcome): History {
  const { kind, app } = event
  if (!isHint(kind)) return past
  if (kind === 'app' && app && (what === 'never' || what === 'resume')) {
    const muted = past.muted.filter((id) => id !== app)
    if (what === 'never') muted.push(app)
    return { ...past, muted, apps: what === 'resume' ? past.apps.filter((id) => id !== app) : past.apps }
  }
  const count = past.hints[kind]
  const next =
    what === 'resume'
      ? fresh()
      : what === 'never'
        ? { ...count, off: true }
        : what === 'used'
          ? { ...count, ignored: 0, used: count.used + 1 }
          : { ...count, ignored: count.ignored + 1 }
  return {
    ...past,
    shown: past.shown + Number(what === 'shown'),
    apps:
      kind === 'app' && app && (what === 'shown' || what === 'used') && !past.apps.includes(app)
        ? [...past.apps, app]
        : past.apps,
    hints: { ...past.hints, [kind]: next },
  }
}
