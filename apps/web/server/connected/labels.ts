// What an action may do, from the labels it comes with. The labels are "best effort", so its name has to agree.

import type { Press } from '@app/core/connected/act'

/** "look" runs at once, "change" waits for a press, "never" isn't offered at all. */
export type Weight = 'look' | 'change' | 'never'

const LOOKS = new Set(['GET', 'LIST', 'FIND', 'SEARCH', 'FETCH', 'QUERY', 'READ', 'RETRIEVE', 'CHECK', 'COUNT', 'LOOKUP', 'VIEW', 'SHOW', 'BROWSE', 'BATCH', 'FILTER', 'DESCRIBE', 'EXPORT', 'DOWNLOAD', 'TEST', 'VALIDATE', 'PREVIEW', 'COMPARE', 'ALL'])
const CHANGES = /(?:^|_)(?:SEND|CREATE|UPDATE|INSERT|REPLY|POST|INVITE|ADD|SET|PATCH|WRITE|UPLOAD|MOVE|ARCHIVE|PAY|TRANSFER|APPROVE|RUN|EXECUTE|START|STOP|CANCEL|SUBMIT|SHARE|PUBLISH)(?:_|$)/
const DELETES = /(?:^|_)(?:DELETE|REMOVE|TRASH|PURGE|DESTROY|ERASE|WIPE|REVOKE|UNSUBSCRIBE|CLEAR|EMPTY|DROP|CANCEL)(?:_|$)/

/** Money never moves from here, whoever presses. */
const PAYS = /(?:^|_)(?:PAY|PAYMENT|PAYOUT|CHARGE|REFUND|TRANSFER|WITHDRAW|DEPOSIT|PURCHASE|CHECKOUT|BUY|SELL|TRADE|SWAP|DONATE)(?:_|$)/

/** GMAIL_FETCH_EMAILS in "gmail" is FETCH_EMAILS. */
const ownName = (slug: string, app: string) => {
  const prefix = `${app.replaceAll('-', '_').toUpperCase()}_`
  return slug.startsWith(prefix) ? slug.slice(prefix.length) : slug
}

const isLook = (name: string) => LOOKS.has(name.split('_')[0] ?? '') || !CHANGES.test(name)

export function weightOf(slug: string, app: string, labels: readonly string[]): Weight {
  const name = ownName(slug, app)
  if (labels.includes('destructiveHint') || DELETES.test(name)) return 'never'
  if (!labels.includes('readOnlyHint') || labels.includes('createHint') || labels.includes('updateHint')) return PAYS.test(name) ? 'never' : 'change'
  // Labelled as reading. A name that starts with a word for looking settles it, and so does one with no word for changing.
  return isLook(name) ? 'look' : 'change'
}

const PRESSES: readonly (readonly [Press, RegExp])[] = [
  ['send', /(?:^|_)(?:SEND|REPLY|FORWARD|POST|INVITE|SHARE|PUBLISH|TWEET|COMMENT)(?:_|$)/],
  ['change', /(?:^|_)(?:UPDATE|PATCH|EDIT|MODIFY|MOVE|RENAME|SET|REPLACE|CHANGE|RESCHEDULE)(?:_|$)/],
  ['add', /(?:^|_)(?:CREATE|ADD|INSERT|UPLOAD|APPEND|SAVE|MAKE|SCHEDULE|QUICK)(?:_|$)/],
]
const wordFor = (words: string) => PRESSES.find(([, says]) => says.test(words))?.[0]
/** The word on the key. "Do it" fits whatever has none. */
export const pressOf = (slug: string, app: string): Press => {
  const [first = '', ...rest] = ownName(slug, app).split('_')
  return wordFor(first) ?? wordFor(rest.join('_')) ?? 'do'
}

/** Words of theirs that nobody says. */
const SAID: Record<string, string> = { patch: 'change', insert: 'add', upsert: 'add or change', modify: 'change', append: 'add' }
/** "Patch Event" as somebody would say it: "Change event". The app's own name, and one such as GitHub or PDF, keeps its capitals. */
export const titleOf = (name: string, app = '') => {
  const own = new Set(app.split(' '))
  const words = name.replace(/\s*\((?:v\d+|deprecated)\)/gi, '').trim().split(/\s+/).map((word) => (/^\p{Lu}\p{Ll}+$/u.test(word) && !own.has(word) ? word.toLowerCase() : word))
  const [first = '', ...rest] = words
  const said = SAID[first] ?? first
  return [said.slice(0, 1).toUpperCase() + said.slice(1), ...rest].join(' ')
}
