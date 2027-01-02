// Words on a page of ours, found where they stand, and marked without touching the page: the browser paints over them (CSS Custom Highlight). A browser that can't do that shows no marks, and nothing else is different.
import type { Box } from '@kakite/core/asking/seeing'

/** What's no text somebody reads there: what's pressed, what only shows that there's more, and Kakite's own shape round the camera. */
const NOT_READ =
  'script, style, noscript, button, nav, textarea, select, svg, [hidden], [aria-hidden="true"], .sr, .who-signs, .signer-says, .watch-panel'
const isSpace = (letter: string) => /[\s\u200b\ufeff]/u.test(letter)
const bare = (words: string) => [...words].filter((letter) => !isSpace(letter)).join('')

type Page = { letters: string; /** Which piece of text each letter is in, and where. */ at: [Text, number][] }
function read(): Page {
  const at: Page['at'] = [],
    letters: string[] = [],
    walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (node) =>
      node.parentElement?.closest(NOT_READ) || !node.parentElement?.checkVisibility()
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
    )
  while (walk.nextNode()) {
    const text = walk.currentNode as Text
    for (let i = 0; i < text.data.length; i += 1) {
      const letter = text.data[i]!
      if (isSpace(letter)) continue
      letters.push(letter)
      at.push([text, i])
    }
  }
  return { letters: letters.join(''), at }
}
const sizeAt = ({ at }: Page, i: number) => Number.parseFloat(getComputedStyle(at[i]![0].parentElement!).fontSize)

/** One of its sentences, from its first letter to its last. */
export type Spot = { from: [Text, number]; to: [Text, number] }
const rangeOf = ({ from, to }: Spot) => {
  const range = new Range()
  range.setStart(from[0], from[1])
  range.setEnd(to[0], to[1] + 1)
  return range
}
/** Where each of these sentences stands. The same words can lie there twice, like a letter and its small paper in the tray: then it's where the letters are largest. */
export function findWords(sentences: readonly string[]): (Spot | undefined)[] {
  const page = read(),
    wanted = sentences.map(bare),
    first = wanted.findIndex((one) => one && page.letters.includes(one))
  if (first === -1) return sentences.map(() => undefined)
  let best = -1
  for (let i = page.letters.indexOf(wanted[first]!); i !== -1; i = page.letters.indexOf(wanted[first]!, i + 1))
    if (best === -1 || sizeAt(page, i) > sizeAt(page, best)) best = i
  let from = best
  return wanted.map((one, n) => {
    if (!one || n < first) return undefined
    const begins = page.letters.indexOf(one, from)
    if (begins === -1) return undefined
    from = begins + one.length
    return { from: page.at[begins]!, to: page.at[from - 1]! }
  })
}

const PALE = 'kakite-signed',
  STRONG = 'kakite-signing'
/** A part of all of them, from the beginning: the marker runs over them. */
function upTo(spots: Spot[], share: number): Range[] {
  if (share >= 1) return spots.map(rangeOf)
  const ranges = spots.map(rangeOf),
    lengths = ranges.map((range) => range.toString().length)
  let left = Math.round(lengths.reduce((sum, one) => sum + one, 0) * share)
  return ranges.flatMap((range, i) => {
    const long = lengths[i]!,
      has = Math.min(long, left)
    left -= has
    if (!has) return []
    if (has < long && range.startContainer === range.endContainer)
      range.setEnd(range.startContainer, range.startOffset + has)
    return [range]
  })
}
/** All of it pale, and the sentence that's being signed strong. */
export function markWords(all: Spot[], now?: Spot, share = 1) {
  if (!('highlights' in CSS)) return
  CSS.highlights.set(
    PALE,
    new Highlight(
      ...upTo(
        all.filter((one) => one !== now),
        share,
      ),
    ),
  )
  if (now) CSS.highlights.set(STRONG, new Highlight(rangeOf(now)))
  else CSS.highlights.delete(STRONG)
}
export function unmarkWords() {
  if (!('highlights' in CSS)) return
  CSS.highlights.delete(PALE)
  CSS.highlights.delete(STRONG)
}

/** Round all of them, as far as they can be seen. */
export function boxOf(spots: Spot[]): Box | undefined {
  const all = spots.flatMap((spot) => [...rangeOf(spot).getClientRects()]).filter(({ width }) => width > 0)
  if (!all.length) return undefined
  const left = Math.min(...all.map((one) => one.left)),
    top = Math.max(0, Math.min(...all.map((one) => one.top)))
  return [
    left,
    top,
    Math.max(...all.map((one) => one.right)) - left,
    Math.min(innerHeight, Math.max(...all.map((one) => one.bottom))) - top,
  ]
}
/** A long letter goes along with them, inside the paper it's on. */
export function bringIntoSight(spot: Spot) {
  const its = rangeOf(spot).getBoundingClientRect()
  for (let up = spot.from[0].parentElement; up && up !== document.body; up = up.parentElement) {
    if (up.scrollHeight <= up.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(up).overflowY)) continue
    const room = up.getBoundingClientRect()
    // In sight in this one. What's around it can still hide it.
    if (its.top >= room.top && its.bottom <= room.bottom) continue
    up.scrollBy({ top: its.top - room.top - room.height / 3, behavior: 'smooth' })
    return
  }
}
