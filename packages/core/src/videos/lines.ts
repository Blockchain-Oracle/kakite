// The English under a video: what each line says, and from when to when it's shown.
import { CHARS_PER_SECOND, LINE_CHARS, LINE_S } from '../constants/videos.ts'
import { saysTheSame } from '../signing/compare.ts'

/** In seconds from the start of the film. */
export type Line = {
  id: string
  from: number
  to: number
  text: string
  /** They changed the words themselves, so no reader is asked about them any more. */
  isTheirs?: boolean
  /** What another reading said where it meant something else, and the lines it would stand in for. */
  other?: { text: string; ids: string[] }
}
type Spoken = { start: number; end: number; text: string }

const CLAUSE_END = /[.!?;:,—–]$/

/** Cuts a long sentence into pieces that fit under the picture: at a comma or a full stop if one is near the middle, otherwise between two words. */
export function split(text: string, most = LINE_CHARS): string[] {
  const words = text.trim().split(/\s+/)
  const whole = words.join(' ')
  if (whole.length <= most || words.length < 2) return whole ? [whole] : []
  const middle = whole.length / 2
  let best = { at: 1, cost: Infinity }
  let length = 0
  for (const [i, word] of words.slice(0, -1).entries()) {
    length += word.length + (i > 0 ? 1 : 0)
    const cost = Math.abs(length - middle) - (CLAUSE_END.test(word) ? whole.length / 4 : 0)
    if (cost < best.cost) best = { at: i + 1, cost }
  }
  return [words.slice(0, best.at), words.slice(best.at)].flatMap((half) => split(half.join(' '), most))
}

/** Long enough to be read once without hurrying. */
export const readingTime = (text: string) => Math.min(LINE_S.most, Math.max(LINE_S.least, text.length / CHARS_PER_SECOND))

/** What a part of the film says, as lines at the moments they were signed. `offset` is where the part starts, `end` where it stops. */
export function linesFrom(spoken: readonly Spoken[], offset: number, end: number, newId: () => string): Line[] {
  return spoken.flatMap(({ start, end: stop, text }) => {
    const pieces = split(text)
    const letters = pieces.join('').length || 1
    const [first, last] = [offset + Math.max(0, start), Math.min(end, offset + Math.max(stop, start))]
    let at = first
    return pieces.map((piece): Line => {
      const from = at
      at += ((last - first) * piece.length) / letters
      return { id: newId(), from, to: at, text: piece }
    })
  })
}

type Signed = { text: string; segments: readonly Spoken[] }

/** One signed sentence under its own film. Words they changed or had written in another language stand where the signed ones were. */
export function linesUnder(signed: Signed, text: string, seconds: number): Line[] {
  let many = 0
  const newId = () => String(many++)
  const [first, last] = [signed.segments[0], signed.segments.at(-1)]
  const isAsRead = first !== undefined && signed.text.trim() === text.trim()
  const spoken = isAsRead ? signed.segments : [{ start: first?.start ?? 0, end: Math.max(last?.end ?? seconds, (first?.start ?? 0) + readingTime(text)), text }]
  return settle(linesFrom(spoken, 0, seconds, newId), seconds)
}

/** In order, never two at once, and each shown long enough to read where there's room after it. */
export function settle(lines: readonly Line[], seconds: number): Line[] {
  const inOrder = lines.toSorted((one, other) => one.from - other.from)
  return inOrder.map((line, i) => {
    const room = (inOrder[i + 1]?.from ?? seconds + LINE_S.gap) - LINE_S.gap
    const wanted = Math.max(line.to, line.from + readingTime(line.text))
    return { ...line, to: Math.max(line.from + 0.2, Math.min(room, wanted)) }
  })
}

export const lineAt = (lines: readonly Line[], now: number) => lines.findLast(({ from, to }) => now >= from && now < to)

const two = (number: number, digits = 2) => String(number).padStart(digits, '0')
const stamp = (seconds: number, point: string) => {
  const ms = Math.round(seconds * 1_000)
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1_000) % 60)}${point}${two(ms % 1_000, 3)}`
}
const said = (lines: readonly Line[]) => lines.filter(({ text }) => text.trim())

export const asSrt = (lines: readonly Line[]) =>
  said(lines)
    .map(({ from, to, text }, i) => `${i + 1}\n${stamp(from, ',')} --> ${stamp(to, ',')}\n${text.trim()}\n`)
    .join('\n')

export const asVtt = (lines: readonly Line[]) =>
  `WEBVTT\n\n${said(lines)
    .map(({ from, to, text }) => `${stamp(from, '.')} --> ${stamp(to, '.')}\n${text.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;')}\n`)
    .join('\n')}`

export const asText = (lines: readonly Line[]) => `${said(lines).map(({ text }) => text.trim()).join('\n')}\n`

/** Moves one end of a line to where the film stands. A neighbour in the way gives up the room. */
export function moveLine(lines: readonly Line[], id: string, end: 'from' | 'to', at: number): Line[] {
  const SHORTEST_S = 0.3
  return lines
    .map((line) => {
      if (line.id === id) return end === 'from' ? { ...line, from: at, to: Math.max(line.to, at + SHORTEST_S) } : { ...line, to: at, from: Math.min(line.from, at - SHORTEST_S) }
      return line
    })
    .toSorted((one, other) => one.from - other.from)
    .map((line, i, all) => {
      const next = all[i + 1]
      return next && line.to > next.from ? { ...line, to: Math.max(line.from + 0.1, next.from) } : line
    })
}

const joined = (lines: readonly { text: string }[]) => lines.map(({ text }) => text).join(' ')

/** Lays a second reading beside the first. Where the two mean something else, the line gets the other one to choose from. */
export function withDoubts(lines: readonly Line[], second: readonly Line[]): Line[] {
  const doubts = new Map<string, Line['other']>()
  const [mine, theirs] = [lines.toSorted((one, other) => one.from - other.from), second.toSorted((one, other) => one.from - other.from)]
  // One reader may hear two sentences where the other hears one. Whatever overlaps is compared together.
  while (mine.length > 0) {
    const group = { mine: mine.splice(0, 1), theirs: [] as Line[] }
    for (let isGrowing = true; isGrowing; ) {
      const all = [...group.mine, ...group.theirs]
      const [from, to] = [Math.min(...all.map((line) => line.from)), Math.max(...all.map((line) => line.to))]
      const touches = (line: Line) => Math.min(line.to, to) - Math.max(line.from, from) > Math.min(line.to - line.from, to - from) / 3
      const [moreMine, moreTheirs] = [mine.filter(touches), theirs.filter(touches)]
      for (const line of moreMine) group.mine.push(...mine.splice(mine.indexOf(line), 1))
      for (const line of moreTheirs) group.theirs.push(...theirs.splice(theirs.indexOf(line), 1))
      isGrowing = moreMine.length > 0 || moreTheirs.length > 0
    }
    const [first] = group.mine
    const [text, other] = [joined(group.mine), joined(group.theirs)]
    if (first && other && !group.mine.some(({ isTheirs }) => isTheirs) && !saysTheSame(text, other)) doubts.set(first.id, { text: other, ids: group.mine.map(({ id }) => id) })
  }
  return lines.map((line) => (doubts.has(line.id) ? { ...line, other: doubts.get(line.id) } : line))
}

/** Takes the other reading, in place of the lines it stands in for. */
export function takeOther(lines: readonly Line[], id: string): Line[] {
  const line = lines.find((one) => one.id === id)
  if (!line?.other) return [...lines]
  const { text, ids } = line.other
  const to = Math.max(...lines.filter((one) => ids.includes(one.id)).map((one) => one.to))
  let many = 0
  const taken = linesFrom([{ start: line.from, end: to, text }], 0, to, () => (many++ === 0 ? id : `${id}.${many}`))
  return [...lines.filter((one) => !ids.includes(one.id)), ...taken.map((one) => ({ ...one, isTheirs: true }))].toSorted((one, other) => one.from - other.from)
}
