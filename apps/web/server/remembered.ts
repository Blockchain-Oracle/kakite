// Lines from the memory on the person's device, on their way to the model. They come with the question and are gone with the answer.
import 'server-only'
import type { Remembered, SentLine } from '@app/core/memory/contract'
import { plain } from './front'

const DAY_MS = 86_400_000
const inFull = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const NEAR: Partial<Record<number, string>> = { [-1]: 'yesterday', 0: 'today', 1: 'tomorrow' }

/** "Friday, January 1, 2027 (tomorrow)", so nobody has to work it out. */
function dayInFull(day: string, now: string) {
  const at = Date.parse(`${day}T00:00:00Z`)
  if (Number.isNaN(at)) return day
  const near = NEAR[Math.round((at - Date.parse(`${now.slice(0, 10)}T00:00:00Z`)) / DAY_MS)]
  return `${inFull.format(at)}${near ? ` (${near})` : ''}`
}
/** "15:00, 3:00 PM": whichever way it's written later, it's the same time. */
function timeInFull(time: string) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return `${time}, ${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

const KINDS: Record<SentLine['kind'], string> = { moment: 'happened', person: 'who somebody is', promise: 'promise', date: 'on a day', fact: 'worth knowing', manner: 'how they write to' }

const IN = { calendar: 'in their calendar', mail: 'a message in their mail' }

function inWords({ kind, text, who, said, on, by, day, time, isDone, in: app }: SentLine, now: string) {
  const about = who.length > 0 && !who.some((name) => text.includes(name)) ? [`about ${who.join(', ')}`] : []
  const whose = by ? [by === 'them' ? 'promised to them' : said === 'them' ? 'asked of them by somebody else' : 'promised by them'] : []
  const when = day ? [`for ${dayInFull(day, now)}${time ? ` at ${timeInFull(time)}` : ''}`] : []
  const from = app === 'calendar' ? [] : [`${app === 'mail' ? 'came' : 'kept'} ${dayInFull(on, now)}, ${said === 'you' ? 'their own words' : 'somebody else’s words'}`]
  const words = plain(text.replaceAll(/\s+/g, ' '))
  return [app ? IN[app] : KINDS[kind], ...about, ...whose, app === 'calendar' ? words.replace(/(?<=, until )\d{2}:\d{2}$/, timeInFull) : words, ...when, ...(isDone ? ['done'] : []), ...from].join(' · ')
}

/** What was looked at just now, so that nothing there is an answer too. */
export const lookedAt = ({ calendar, mail }: Remembered, now: string) =>
  [
    ...(calendar ? [`Their calendar was read just now from ${dayInFull(calendar.from, now)} to ${dayInFull(calendar.to, now)}. Everything in it is in the lines marked "in their calendar". A day or an hour without one has nothing planned, and they are free then. That is an answer: it is "tell", not "unknown".`] : []),
    ...(mail ? ['Their mail was read just now. Every message from a person in the last days that they have not answered is in the lines marked "a message in their mail". If there are none, nobody is waiting for an answer. That is "tell" too. Asked who wrote or who is waiting, say how many people wrote, then who needs an answer and what they want.'] : []),
  ].join('\n')

/** Each with a number the model can name it by, and with what may be taken from it. */
export function numbered(lines: readonly SentLine[], now: string) {
  const all = lines.map((line, i) => ({ id: line.id, number: i + 1, text: inWords(line, now) }))
  return {
    text: all.length === 0 ? 'Nothing kept fits this.' : all.map(({ number, text }) => `[${number}] ${text}`).join('\n'),
    /** To check what's written against. */
    sources: all.map(({ id, text }) => ({ id, text })),
    idOf: (number: number) => all.find((line) => line.number === number)?.id,
  }
}
