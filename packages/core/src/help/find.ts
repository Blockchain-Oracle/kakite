// Finding the right answer on the help page: by a word that's typed, or by a whole question, which is what someone signs.
import MiniSearch from 'minisearch'

export type Findable = { id: string; ask: string; /** Everything the answer says, in their language and in English. */ text: string }

/** Without accents and capitals, so "camera" finds "Cámara". */
const plain = (text: string) => text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()
/** What a question is made of, and says nothing about what it's after. */
const IGNORED = new Set(
  'a an the is are was am be been i you he she it we they me my your his her its this that these those to of in on at for from with and or but not no so if as can could will would do does did done have has had how what when where why who which there here please help want need use make get tell know kakite'.split(' '),
)
/** "Deleting" finds "delete", and "calls" finds "call". */
const stem = (word: string) => word.replace(/(?<=\p{L}{3})(?:ings?|e[dsr]|s|e|y)$/u, '')
const asTerm = (word: string) => (IGNORED.has(plain(word)) ? null : stem(plain(word)))

/** What people sign, beside the word our answers use. */
const ALSO_SAID: Record<string, string> = { erase: 'delete', remove: 'delete', forget: 'delete', phone: 'phone', wrong: 'read me wrong', mistake: 'read me wrong', incorrect: 'read me wrong', zoom: 'call', meeting: 'call', subtitles: 'captions video english', caption: 'video english', spanish: 'another language', translate: 'another language', letter: 'letter', mail: 'letter message', text: 'message', reply: 'answer', respond: 'answer', dark: 'light', limit: 'signing for today', time: 'signing for today', broken: 'down' }

const MOST = 4

/** The answers that fit, best first. A word finds everything it's in. A question finds the few it's most likely about. */
export function findHelp(items: readonly Findable[], wanted: string): string[] {
  const parts = plain(wanted).split(/\s+/).filter(Boolean)
  if (parts.length === 0) return items.map(({ id }) => id)
  const holding = items.filter(({ ask, text }) => {
    const all = plain(`${ask} ${text}`)
    return parts.every((part) => all.includes(part))
  })
  if (holding.length > 0) return holding.map(({ id }) => id)
  const index = new MiniSearch<Findable>({ fields: ['ask', 'text'], processTerm: asTerm })
  index.addAll(items)
  const also = parts.flatMap((part) => ALSO_SAID[part.replaceAll(/[^\p{L}]/gu, '')] ?? [])
  const found = index.search([wanted, ...also].join(' '), { boost: { ask: 3 }, prefix: (term) => term.length > 3, fuzzy: (term) => (term.length > 4 ? 0.2 : false) })
  const best = found[0]?.score ?? 0
  return found.filter(({ score }) => score >= best * 0.4).slice(0, MOST).map(({ id }) => String(id))
}
