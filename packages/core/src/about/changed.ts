// What's different between two versions of the same words: what went, and what's new.
export type Part = { words: string; is: 'same' | 'gone' | 'new' }

/** Longer than this, or with less than this share in common, one is shown under the other: a page full of crossed-out words says nothing. */
const MOST_COMPARED = 600,
  ENOUGH_THE_SAME = 0.3

/** A word with the space or the line behind it, so putting them together gives the text again. */
const wordsOf = (text: string) => text.match(/\S+\s*/g) ?? []
const bare = (word: string) => word.trim()

export function whatChanged(old: string, now: string): Part[] {
  const from = wordsOf(old.trim()),
    to = wordsOf(now.trim())
  const whole: Part[] = [
    { words: old.trim(), is: 'gone' },
    { words: now.trim(), is: 'new' },
  ]
  if (from.length > MOST_COMPARED || to.length > MOST_COMPARED) return whole

  // How many words the rest of both have in common, from each place on.
  const common = Array.from({ length: from.length + 1 }, () => new Uint16Array(to.length + 1)),
    at = (i: number, j: number) => common[i]?.[j] ?? 0
  for (let i = from.length - 1; i >= 0; i--)
    for (let j = to.length - 1; j >= 0; j--)
      common[i]![j] = bare(from[i]!) === bare(to[j]!) ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1))
  if (at(0, 0) < ENOUGH_THE_SAME * Math.min(from.length, to.length)) return whole

  const parts: Part[] = []
  const add = (words: string, is: Part['is']) => {
    const last = parts.at(-1)
    if (last?.is === is) last.words += words
    else parts.push({ words, is })
  }
  let i = 0,
    j = 0
  while (i < from.length || j < to.length) {
    if (i < from.length && j < to.length && bare(from[i]!) === bare(to[j]!)) {
      add(to[j]!, 'same')
      i++
      j++
    } else if (i < from.length && (j >= to.length || at(i + 1, j) >= at(i, j + 1))) add(from[i++]!, 'gone')
    else add(to[j++]!, 'new')
  }
  return asOne(parts)
}

/** One word that stayed, between two that changed, goes with them: word by word it can't be read. What went comes first, then what's there instead. */
function asOne(parts: readonly Part[]): Part[] {
  const all: Part[] = []
  let gone = '',
    fresh = ''
  const put = () => {
    if (gone) all.push({ words: gone, is: 'gone' })
    if (fresh) all.push({ words: fresh, is: 'new' })
    gone = fresh = ''
  }
  parts.forEach(({ words, is }, i) => {
    if (is === 'gone') gone += words
    else if (is === 'new') fresh += words
    else if (i && i < parts.length - 1 && wordsOf(words).length === 1) {
      gone += words
      fresh += words
    } else {
      put()
      all.push({ words, is })
    }
  })
  put()
  return all
}
