// What an app answers, made ready to be read. Other people wrote it, it's as large as they like, and it may try to talk to whoever reads it.
import { MOST_SEEN } from '@app/core/constants/agent'
import { onTheirWall } from '@app/core/connected/moment'
import { MOMENTS } from '../connected/origins.ts'
import { cleaned, isInside, TAG } from '../connected/values.ts'
import { dayInFull, timeInFull } from '../in-full.ts'

const HIDDEN = /<(style|script|head|title|template)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi
const TAGS = new RegExp(TAG.source, 'gi')
const PICTURE = /!\[[^\]]*\]\([^)]*\)/g
const NAMED_LINK = /\[([^\]]*)\]\([^)]*\)/g
const LINK = /\b(?:https?:\/\/|www\.)[^\s"'<>)\]]+/gi
/** A file, a picture or a key, written out as letters. */
const BLOB = /[\w+/=-]{300,}/g
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Only what a person would read of it. */
function asRead(text: string) {
  const plain = (cleaned(text) as string).replaceAll(BLOB, ' ').replaceAll(HIDDEN, ' ').replaceAll(TAGS, ' ').replaceAll(PICTURE, ' ').replaceAll(NAMED_LINK, '$1')
  // What was written as &lt;b&gt; was meant to be read as it stands.
  const said = plain.replaceAll(/&(?:#(\d{1,6})|(\w{2,5}));/g, (all, code: string | undefined, name: string | undefined) => (code ? String.fromCodePoint(Number(code)) : (ENTITIES[name ?? ''] ?? all)))
  return said.replaceAll(LINK, '(link)').replaceAll(/[^\S\n]+/g, ' ').replaceAll(/\s*\n\s*\n\s*/g, '\n\n').trim()
}

type Limits = { items: number; letters: number }
const DEEPEST_SEEN = 8

const isSomething = (one: unknown) => one !== undefined && one !== null && one !== '' && !(Array.isArray(one) && one.length === 0) && !(isInside(one) && Object.keys(one).length === 0)

function within(value: unknown, limits: Limits, depth = 0): unknown {
  if (typeof value === 'string') {
    const text = asRead(value)
    return text === '(link)' ? '' : text.length > limits.letters ? `${text.slice(0, limits.letters)}…` : text
  }
  if (typeof value !== 'object' || value === null) return value
  if (depth >= DEEPEST_SEEN) return undefined
  if (Array.isArray(value)) return value.slice(0, limits.items).map((one) => within(one, limits, depth + 1)).filter(isSomething)
  return Object.fromEntries(Object.entries(value).map(([name, one]) => [name, within(one, limits, depth + 1)] as const).filter(([, one]) => isSomething(one)))
}

/** From generous to strict, until it fits. */
const TRIES: readonly Limits[] = [{ items: 25, letters: 2_000 }, { items: 15, letters: 700 }, { items: 8, letters: 300 }, { items: 4, letters: 150 }]

/** What came back, as small as it has to be. Codes and names of parts stay as they were. */
export function asSeen(answer: unknown): { seen: unknown; isCut: boolean } {
  for (const limits of TRIES) {
    const seen = within(answer, limits)
    if ((JSON.stringify(seen) ?? '').length <= MOST_SEEN) return { seen, isCut: limits !== TRIES[0] || hasMore(answer, limits) }
  }
  return { seen: undefined, isCut: true }
}
const hasMore = (value: unknown, limits: Limits, depth = 0): boolean =>
  typeof value === 'object' && value !== null && depth < DEEPEST_SEEN && ((Array.isArray(value) && value.length > limits.items) || Object.values(value).some((one) => hasMore(one, limits, depth + 1)))

/** Seconds or thousandths since 1970, as some apps write a moment. */
const COUNTED = /(?<![\w.-])1[5-9]\d{8}(?:\d{3}|\.\d+)?(?![\w.-])/g
const asMoment = (counted: string) => new Date(counted.length === 13 ? Number(counted) : Number(counted) * 1000).toISOString()

/** Each moment with the day and the hour it is on their own wall, so nobody has to work it out. */
export function withClock(text: string, now: string, zone: string) {
  const inFull = (moment: string) => {
    const { day, time } = onTheirWall(moment, zone)
    return `${dayInFull(day, now)}${time ? ` at ${timeInFull(time)}` : ''}`
  }
  return text.replaceAll(new RegExp(`${MOMENTS.source}|${COUNTED.source}`, 'g'), (moment) => `${moment} {${inFull(/^\d{4}-/.test(moment) ? moment : asMoment(moment))}}`)
}
