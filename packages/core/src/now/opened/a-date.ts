// "Dinner at mine on Saturday at 7!": a time in what they've just opened that could go into their calendar. Nobody asked, so it's only said when day, hour and what it is are all certain.
import { nameOfIt } from '../../day/into-calendar.ts'
import { usuallyMs } from '../../day/how-long.ts'
import { HAS_A_DAY, timeIn } from '../../day/in-letter.ts'
import { A_TIME_BETWEEN } from '../../sentence/when/only.ts'
import { when } from '../../sentence/when/read.ts'
import { dayAndTime } from '../../when.ts'
import type { Here, Message, Part } from './written.ts'

export type Spot = { piece: number; words?: string }
export type ADate = {
  /** In their words, as it stands there. Kakite's own, when the day and the hour stand apart. */ said: string
  isQuote: boolean
  title: string
  start: string
  end: string
  spots: Spot[]
}

/** A letter that goes on for longer has more in it than one time. */
const LONGEST = 4_000,
  /** So many words say a day and an hour at most: "on Saturday the 9th of January at half past seven". */ MOST_WORDS = 9,
  /** "9 January", "9.1.", "the 9th": it's the same day whenever that was written. */
  ON_A_DATE =
    /\b(?:\d{1,2}(?:st|nd|rd|th)?\.? (?:of )?(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)|(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.? \d{1,2})/i,
  /** They belong to it, and it can be read without them. */
  TIMELY =
    /^(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|20\d\d|tonight|tomorrow|today|next|this|the|[ap]\.?m\.?|o['’]clock|\d{1,2}(?:st|nd|rd|th)?)[,.!?]*$/i,
  ANY_TIME = new RegExp(String.raw`\b${A_TIME_BETWEEN}`, 'iu'),
  ENDS = /[\s,.;:!?)”"’]+$/

const isSoon = (a: string, b: Date) => Math.abs(Date.parse(a) - +b) < 60_000

/** The words that say it, and nothing round them. */
function spanIn({ words }: Part, at: string, written: Date, zone: string): string | undefined {
  const all = [...words.matchAll(/\S+/g)].map((one) => ({
      from: one.index,
      to: one.index + one[0].length,
      is: one[0],
    })),
    says = (from: number, to: number) => {
      const its = when(words.slice(all[from]!.from, all[to]!.to), { for: 'calendar', now: written, zone }),
        could =
          its.is === 'at'
            ? [its.at]
            : its.is === 'unsure'
              ? its.could.flatMap((one) => ('at' in one ? [one.at] : []))
              : []
      return could.some((one) => isSoon(at, one))
    }
  for (let size = 2; size <= MOST_WORDS; size++)
    for (let from = 0; from + size <= all.length; from++) {
      let first = from,
        last = from + size - 1
      if (!says(first, last)) continue
      while (first > 0 && TIMELY.test(all[first - 1]!.is) && says(first - 1, last)) first--
      while (last + 1 < all.length && TIMELY.test(all[last + 1]!.is) && says(first, last + 1)) last++
      return words
        .slice(all[first]!.from, all[last]!.to)
        .replace(/^(?:on|at|this|for|from|the)\s+/i, '')
        .replace(ENDS, '')
    }
  return undefined
}

/** The newest message that names a time still to come. Somebody who says another one after it makes it uncertain. */
export function dateIn(messages: readonly Message[], here: Here): ADate | undefined {
  for (const message of messages.toReversed()) {
    const words = message.parts.map((one) => one.words).join('\n')
    if (!words || words.length > LONGEST) continue
    const written = message.at ?? here.now,
      asked = timeIn(
        {
          words,
          about: message.about?.words,
          at: new Date(written).toISOString(),
          // Only an hour, and the day may have been named somewhere else.
          isLater: true,
        },
        here,
      )
    if (!asked?.at) {
      if (ANY_TIME.test(words) && HAS_A_DAY.test(words) && messages.length > 1) return undefined
      continue
    }
    // Nobody knows when that was written, and "Saturday" may have been long ago.
    if (message.at === undefined && !ON_A_DATE.test(words)) return undefined
    const title = nameOfIt({
      words,
      about: message.about?.words,
      at: new Date(written).toISOString(),
      name: message.by,
    })
    if (!title) return undefined
    const found = message.parts.flatMap((part) => {
        const its = spanIn(part, asked.at!, new Date(written), here.zone)
        return its ? [{ part, its }] : []
      })[0],
      spots = found
        ? [{ piece: found.part.piece, words: found.its }]
        : message.parts
            .filter((part) => ANY_TIME.test(part.words) && HAS_A_DAY.test(part.words))
            .map(({ piece }) => ({ piece }))
    // It's further down, so there'd be no seeing what this is about.
    if (
      found
        ? !found.part.isSeen
        : !message.parts.some((part) => part.isSeen && spots.some(({ piece }) => piece === part.piece))
    )
      return undefined
    return {
      said: found?.its ?? dayAndTime(asked.at, new Date(here.now)),
      isQuote: found !== undefined,
      title,
      start: asked.at,
      end: asked.until ?? new Date(Date.parse(asked.at) + usuallyMs(title)).toISOString(),
      spots,
    }
  }
  return undefined
}
