// What Kakite offers by itself, how often, and what became of the ones before. Whether now is a good moment for one is decided in `first.ts`.
import { FIRST_APPS } from '../apps/app.ts'

/** `marked`: they've marked words, and their key would sign them. It asks nothing, and goes by itself. */
export const HINTS = ['app', 'typing', 'date', 'letter', 'form', 'marked'] as const
export type Hint = (typeof HINTS)[number]
export type Offer = { kind: Hint; app?: string }
/** For these the window they've opened is read, on their own computer. So they need a yes of their own. */
export const isRead = (kind: Hint) => kind === 'date' || kind === 'letter' || kind === 'form'
export const LIMIT = { perDay: 3, ignored: 3, learned: 5, hintMs: 8_000, settleMs: 1_500, declineMs: 5_000 }
/** So many words typed by hand, and then a pause. Only then is there something to say about signing. */
export const TYPING = { words: 40, pauseMs: LIMIT.settleMs }
/** So many letters marked, and then nothing for a moment. */
export const MARKED = { letters: 12, afterMs: 450, staysMs: 4_200 }
type Tally = { ignored: number; used: number; off: boolean }
export type History = { day: string; shown: number; apps: string[]; muted: string[]; hints: Record<Hint, Tally> }
const fresh = (): Tally => ({ ignored: 0, used: 0, off: false })
export const emptyHistory = (day: string): History => ({
  day,
  shown: 0,
  apps: [],
  muted: [],
  hints: { app: fresh(), typing: fresh(), date: fresh(), letter: fresh(), form: fresh(), marked: fresh() },
})
export const newDay = (past: History, day: string): History => (past.day === day ? past : { ...past, day, shown: 0 })
export function enabled(past: History, kind: Hint) {
  const count = past.hints[kind]
  // Three times they've seen it. Or they've done it once, and know.
  if (kind === 'marked') return count.ignored < LIMIT.ignored && !count.used
  return !count.off && count.ignored < LIMIT.ignored && (kind !== 'typing' || count.used < LIMIT.learned)
}
/** This one may come up today, as far as what they did with the others goes. */
export function mayStill(past: History, { kind, app }: Offer) {
  if (kind === 'app' && (!app || past.apps.includes(app) || past.muted.includes(app))) return false
  // A tip about what they're doing right now takes none of the day's three.
  return (kind === 'marked' || past.shown < LIMIT.perDay) && enabled(past, kind)
}
/** `knows`: they've signed there by themselves, so nobody has to tell them. */
export type Outcome = 'shown' | 'used' | 'never' | 'resume' | 'knows'
export function record(past: History, event: Offer, what: Outcome): History {
  const { kind, app } = event
  if (what === 'knows') return app && !past.apps.includes(app) ? { ...past, apps: [...past.apps, app] } : past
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
    shown: past.shown + Number(what === 'shown' && kind !== 'marked'),
    apps:
      kind === 'app' && app && (what === 'shown' || what === 'used') && !past.apps.includes(app)
        ? [...past.apps, app]
        : past.apps,
    hints: { ...past.hints, [kind]: next },
  }
}

/** What they type in one box. Only how much of it, never the words. */
export function freshTyping() {
  let typed = 0,
    seen = false
  return {
    add: (words: number) => (typed = Math.max(0, typed + words)),
    /** The hint was there, or they've signed in the middle of it. */
    mark() {
      seen = true
    },
    get seen() {
      return seen
    },
  }
}

/* ---------- an app Kakite knows something for ---------- */

const missed = 'What did I miss?'
export const examples = {
  gmail: 'Which emails need an answer?',
  discord: missed,
  slack: missed,
  notes: 'Sign, and I write it here.',
  googlecalendar: 'What do I have tomorrow?',
  googledocs: 'Sign, and I write it here.',
  notion: 'Which pages did I edit recently?',
  todoist: 'What’s left today?',
  outlook: 'Which emails need an answer?',
} as const
export type Example = keyof typeof examples
export const introName = (app: Example) =>
  FIRST_APPS.find((item) => item.app === app)?.name ?? (app === 'notes' ? 'Notes' : 'Discord')
export const isExample = (id: string): id is Example => Object.hasOwn(examples, id)
export const bundles: Record<string, Example> = {
  'com.apple.Notes': 'notes',
  'com.hnc.Discord': 'discord',
  'com.tinyspeck.slackmacgap': 'slack',
  'notion.id': 'notion',
  'com.todoist.mac.Todoist': 'todoist',
}
export const sites: Record<string, Example> = {
  'mail.google.com': 'gmail',
  'calendar.google.com': 'googlecalendar',
  'docs.google.com': 'googledocs',
  'app.slack.com': 'slack',
  'discord.com': 'discord',
  'www.notion.so': 'notion',
  'app.todoist.com': 'todoist',
  'outlook.live.com': 'outlook',
  'outlook.office.com': 'outlook',
}
/** Whatever has a time in it there is in a calendar already. */
export const CALENDARS = {
  apps: ['com.apple.iCal', 'com.flexibits.fantastical2.mac', 'com.busymac.busycal3', 'com.cron.electron'],
  sites: ['calendar.google.com', 'calendar.notion.so'],
}
/** What's typed there is for a machine. The Mac knows most of them by what they say about themselves. */
export const MACHINES = [
  'com.apple.Terminal',
  'com.googlecode.iterm2',
  'com.mitchellh.ghostty',
  'dev.warp.Warp-Stable',
  'net.kovidgoyal.kitty',
  'org.alacritty',
  'co.zeit.hyper',
  'com.github.wez.wezterm',
  'com.microsoft.VSCode',
  'com.todesktop.230313mzl4w4u92',
]
export const browsers = [
  'com.google.Chrome',
  'com.apple.Safari',
  'org.mozilla.firefox',
  'app.zen-browser.zen',
  'com.microsoft.edgemac',
  'company.thebrowser.Browser',
  'com.brave.Browser',
]
