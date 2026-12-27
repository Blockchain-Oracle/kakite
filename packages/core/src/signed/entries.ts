// Everything a person has signed, as Home lists it. Kept on their computer only.

export type SignedEntry = {
  id: string
  /** When it was signed, in ms. */
  at: number
  /** How long the signing took. */
  seconds: number
  /** The text as it was written. Empty while the clip still has to be read. */
  text: string
  /** The words exactly as they were read. */
  raw: string
  /** The app it went into. Without one it was only copied, or never put anywhere. */
  app?: { name: string; icon?: string }
  /** `differs`: read twice, two answers, nobody has picked. `unread`: the clip is safe, the reading never came. */
  state: 'done' | 'differs' | 'unread'
  /** The other reading, while nobody has picked. */
  other?: string
  /** The second reading, or the person, put a mistake right before it went out. */
  caught?: boolean
}

export type Day = { key: string; when: 'today' | 'yesterday' | Date; entries: SignedEntry[] }

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

export const needsYou = ({ state }: SignedEntry) => state !== 'done'

/** Newest first, in the days the person lived them. */
export function byDay(entries: SignedEntry[], now: number): Day[] {
  const today = new Date(now)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const days = new Map<string, Day>()
  for (const entry of entries.toSorted((a, b) => b.at - a.at)) {
    const date = new Date(entry.at)
    const key = dayKey(date)
    const when = key === dayKey(today) ? 'today' : key === dayKey(yesterday) ? 'yesterday' : date
    const day = days.get(key) ?? { key, when, entries: [] }
    day.entries.push(entry)
    days.set(key, day)
  }
  return [...days.values()]
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .replaceAll(/['’]/g, '') // People type "cant" and mean "can't".
    .toLowerCase()

/** Finds words in what was written, what was read, and the app it went to. */
export function search(entries: SignedEntry[], words: string) {
  const wanted = plain(words).split(/\s+/).filter(Boolean)
  return entries.filter(({ text, raw, app }) => {
    const all = plain(`${text} ${raw} ${app?.name ?? ''}`)
    return wanted.every((word) => all.includes(word))
  })
}

export const totals = (entries: SignedEntry[]) => ({
  sentences: entries.filter(({ text }) => text !== '').length,
  minutes: Math.round(entries.reduce((sum, { seconds }) => sum + seconds, 0) / 60),
  caught: entries.filter(({ caught }) => caught).length,
})
