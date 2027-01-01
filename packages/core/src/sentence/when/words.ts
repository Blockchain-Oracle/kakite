// The first step: "half past six", "Friday next week" and New Year's Day are written in digits, so that only a few ways of writing a day and a time are left to read.
// What a person would have to ask back about is said here too, and then nobody guesses.
export const DAY_MS = 86_400_000
export type Part = 'morning' | 'afternoon' | 'evening' | 'night'
export type Why =
  | 'how-long'
  | 'which-day'
  | 'which-time'
  | 'over'
  | 'no-such-time'
  | 'more-than-one'
  | 'beside-something'
export type Written = {
  text: string
  /** "In the morning", "tonight". It says which seven o'clock. */
  part?: Part
  isAgain?: true
  why?: Why
  /** Days that could be meant, as the wall clock's midnight. */
  days?: number[]
  /** "Friday the 17th" has to be a Friday. */
  weekday?: number
}

const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), // prettier-ignore
  TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' '),
  NTH = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ') // prettier-ignore
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
  DAY = `(?:${DAYS.join('|')})`,
  MONTH = `(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)`,
  UNIT = '(?:hours?|hrs?|h|minutes?|mins?|seconds?|secs?)',
  LONGER = '(?:days?|weeks?|months?|years?)',
  /** "5 November", "November 5th". */
  A_DATE = `(?:\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}\\b|${MONTH} \\d{1,2})(?!\\d)`,
  /** What may stand behind a time. A noun there means the number counts something. */
  ENDS = `(?=\\s*(?:$|[.,!?;:]|\\b(?:to|for|on|in|at|and|or|please|with|about|that|today|tomorrow|tonight|this|next|i|we|my|${DAY}|${MONTH})\\b))`
export const NAMES_A_DATE = new RegExp(`\\b${A_DATE}`),
  NAMES_A_MONTH = new RegExp(`\\b(?:in|during|next|this) ${MONTH}\\b`)
/** Fixed ones only. Easter and Thanksgiving move, and nobody here knows where to. */
const FEASTS: [RegExp, number, number][] = [
  [/\bnew year(?:['’]?s)? eve\b/g, 12, 31],
  [/\bnew year(?:['’]?s)?(?: day)?\b/g, 1, 1],
  [/\b(?:christmas|xmas) eve\b/g, 12, 24],
  [/\b(?:christmas|xmas)(?: day)?\b/g, 12, 25],
  [/\bboxing day\b/g, 12, 26],
  [/\bvalentine['’]?s(?: day)?\b/g, 2, 14],
  [/\bhalloween\b/g, 10, 31],
]
const MOVES =
    /\b(?:easter|thanksgiving|good friday|black friday|ramadan|eid|diwali|passover|hanukkah|chinese new year|lunar new year|mother['’]?s day|father['’]?s day|(?:my|his|her|their|\w+['’]s) birthday)\b/,
  AGAIN = new RegExp(
    `\\b(?:every|each)\\s+(?:other |second |single |\\d+ |few )?(?:${DAY}|day|morning|afternoon|evening|night|weekday|weekend|week|month|year|hour|minutes?|hours|days|weeks|months)\\b|\\b(?:daily|weekly|monthly|yearly|hourly|nightly)\\b|\\b(?:${DAYS.join('s|')}s|weekdays|weekends)\\b|\\b(?:once|twice|\\d+ times) (?:a|per|every) (?:day|week|month|year)\\b`,
  ),
  VAGUE = new RegExp(
    `\\b(?:a )?(?:few|some|several) (?:${UNIT}|${LONGER})\\b|\\b(?:\\d+|an?) ?(?:(?:${UNIT}|${LONGER}) )?or (?:\\d+|so)\\b|\\b\\d+ ?(?:(?:${UNIT}|${LONGER}) )?to \\d+ ?(?:${UNIT}|${LONGER})\\b|\\b\\d+ ?[-–] ?\\d+ ?(?:${UNIT}|${LONGER})\\b|\\b(?:soon|in a (?:bit|while|moment)|some ?time|at some point|one of these days)\\b|(?<!\\d ?\\w+ )\\blater(?: (?:today|on|this week))?\\b`,
  ),
  BESIDE = new RegExp(
    `\\b(?:\\d+(?:\\.\\d+)? ?(?:${UNIT}|${LONGER})|quarter|right|just|shortly) (?:before|after)\\b(?! \\d)|\\b(?:before|after|during|when|once|as soon as) (?:the|my|our|your|his|her|their|i|we|she|he|they|it|lunch|dinner|breakfast|work|school|church|class|bed)\\b`,
  )

export const isoOf = (wall: number) => new Date(wall).toISOString().slice(0, 10)
export const midnightOf = (wall: number) => wall - (((wall % DAY_MS) + DAY_MS) % DAY_MS)
export const weekdayOf = (wall: number) => new Date(wall).getUTCDay()

/** "Twenty-five" is 25, "seven thirty" is 7:30, "nine oh five" is 9:05. */
function numbers(text: string) {
  const small = SMALL.slice(1).join('|'),
    under = SMALL.slice(1, 10).join('|'),
    of = (word: string) => (TENS.includes(word) ? (TENS.indexOf(word) + 2) * 10 : SMALL.indexOf(word)),
    /** "Twenty five" */
    all = (said: string) => said.split(/[ -]/).reduce((sum, word) => sum + of(word), 0),
    TEN = `(?:${TENS.join('|')})(?:[ -](?:${under}))?`,
    LATE = SMALL.slice(10).join('|')
  return text
    // A clock: the hour, and then the minutes. Not "five twenty minute walks".
    .replace(
      new RegExp(
        `\\b(${SMALL.slice(1, 13).join('|')}) (?:(?:oh|o) (${under})|(${TEN}|${LATE}))\\b(?![ -]${UNIT})`,
        'g',
      ),
      (_, hour: string, one?: string, more?: string) =>
        `${of(hour)}:${String(one ? of(one) : all(more!)).padStart(2, '0')}`,
    )
    .replace(new RegExp(`\\b${TEN}\\b`, 'g'), (said) => String(all(said)))
    // "The blue one" and "one of them" are no numbers.
    .replace(new RegExp(`\\b(?:${small})\\b`, 'g'), (said, at: number, whole: string) => {
      if (said !== 'one') return String(of(said))
      const rest = whole.slice(at + 3)
      return new RegExp(`^(?: and a (?:half|quarter)| ?${UNIT}\\b| ${LONGER}\\b| (?:am|pm|o'clock)\\b)`).test(rest) ||
        (/\b(?:at|past|to|by|until|till|from|around|about) $/.test(whole.slice(0, at)) &&
          new RegExp(`^${ENDS}`).test(rest))
        ? '1'
        : said
    })
    // "The third of May" and "on the first", but never "the second one".
    .replace(
      new RegExp(
        `\\b(?:(twenty|thirty)[ -])?(${NTH.join('|')}|thirtieth)\\b(?= (?:of )?(?:${MONTH}|next month)\\b|${ENDS})`,
        'g',
      ),
      (said, ten: string | undefined, one: string, at: number, whole: string) => {
        const before = whole.slice(0, at)
        if (
          !/\b(?:the|on) $/.test(before) &&
          !new RegExp(`${MONTH} $`).test(before) &&
          !/^ (?:of )?\w/.test(whole.slice(at + said.length))
        )
          return said
        const count = (ten ? of(ten) : 0) + (one === 'thirtieth' ? 30 : NTH.indexOf(one) + 1)
        return `${count}th`
      },
    )
}

/** Numbers that count, cost, or name something. "At 10 Downing Street" is not ten o'clock. */
const noTimes = (said: string) =>
  said
    .replace(/\+?\d[\d() -]{6,}\d(?!\d*[-/:])/g, (all) =>
      /^\d{4}-\d\d-\d\d/.test(all) || /^\d{1,2} ?[-–] ?\d{1,2}$/.test(all) ? all : '#',
    )
    .replace(/\b\d{3,}[ -]\d{3,}\b/g, '#')
    .replace(
      /[$€£₦₹]\s?\d[\d.,]*|\b\d[\d.,]*\s?(?:%|percent\b|°|degrees?\b|dollars?\b|euros?\b|pounds?\b|naira\b|rupees?\b|bucks\b|quid\b)/gi,
      '#',
    )
    .replace(
      /\b(room|number|no\.|bus|flight|gate|page|chapter|apartment|flat|floor|size|platform|exit|seat|line|route|step|version|bed|unit|table(?: for)?) \d+\b/gi,
      '$1 #',
    )
    // A street, a shop: the next word has a capital letter, and isn't a day, a month or "I".
    .replace(
      new RegExp(`\\b(at|on) \\d{1,2}(?= (?!I\\b|I['’]|AM\\b|PM\\b|(?:${DAY}|${MONTH})\\b)[A-Z])`, 'gi'),
      (all, at: string, index: number, whole: string) =>
        /^ (?:[A-Z][a-z])/.test(whole.slice(index + all.length)) &&
        !new RegExp(`^ (?:${DAY}|${MONTH})\\b`, 'i').test(whole.slice(index + all.length))
          ? `${at} #`
          : all,
    )

/** A number and what it counts: "3 dogs", "9 people". Hours and days are left alone. */
const counted = (text: string) =>
  text.replace(
    new RegExp(
      `\\b\\d+(?= (?!${UNIT}\\b|${LONGER}\\b|this\\b|is\\b|was\\b|has\\b|please\\b|classes\\b|quarters\\b)(?:people|children|kids|men|women|[a-z]{2,}s)\\b)`,
      'g',
    ),
    '#',
  )

/** "Half past six" is 6:30, "ten to five" is 4:50, "seven o'clock" is 7:00. */
const clocks = (text: string) =>
  text
    .replace(/\bhalf past (\d{1,2})\b/g, '$1:30')
    .replace(/\b(at|by|for|until|till|around|about) half (\d{1,2})\b(?!:)/g, '$1 $2:30')
    .replace(
      new RegExp(
        `\\b(?:an? )?(quarter|5|10|20|25)(?: minutes?| mins?)? (past|after|to|before|till) (\\d{1,2})\\b(?!:|\\d| ?${UNIT}\\b| ?${LONGER}\\b)`,
        'g',
      ),
      (_, some: string, way: string, hour: string) => {
        const minutes = some === 'quarter' ? 15 : Number(some),
          h = Number(hour)
        return way === 'past' || way === 'after'
          ? `${h}:${String(minutes).padStart(2, '0')}`
          : `${h === 1 ? 12 : h - 1}:${60 - minutes}`
      },
    )
    .replace(/\b(\d{1,2}(?::\d\d)?) ?o['’]?clock\b/g, (_, time: string) => (time.includes(':') ? time : `${time}:00`))
    .replace(/\b(?:noon|midday)\b/g, '12:00 pm')
    // Whoever writes 07:00 counts to 24.
    .replace(/\b(0\d:\d\d)\b(?! ?[ap]m)/g, '$1 am')

/** Every length in hours, minutes and seconds with a number in front: "an hour and a half" is 90 minutes. */
const lengths = (text: string) =>
  text
    .replace(new RegExp(`\\b(\\d+)(?:-| more | extra )(${UNIT})\\b`, 'g'), '$1 $2')
    .replace(/\bhalf an? (hour|minute)\b|\bhalf hour\b/g, (all, unit?: string) =>
      unit === 'minute' ? '30 seconds' : '30 minutes',
    )
    .replace(/\b(?:3|three) quarters of an hour\b/g, '45 minutes')
    .replace(/\b(?:a )?quarter (?:of an )?hour\b/g, '15 minutes')
    .replace(/\b(?:an|1|one) hour and a (half|quarter)\b/g, (_, more: string) =>
      more === 'half' ? '90 minutes' : '75 minutes',
    )
    .replace(/\b(?:a|1|one) minute and a half\b/g, '90 seconds')
    .replace(
      /\b(\d+) (hours|minutes) and a (half|quarter)\b/g,
      (_, n: string, unit: string, more: string) => `${n}.${more === 'half' ? '5' : '25'} ${unit}`,
    )
    .replace(
      new RegExp(`\\b(\\d+) and (?:a )?(half|quarter) (${UNIT}|${LONGER})\\b`, 'g'),
      (_, n: string, more: string, unit: string) => `${n}.${more === 'half' ? '5' : '25'} ${unit}`,
    )
    .replace(/\b(\d+) ?h ?(\d{1,2})(?: ?m(?:ins?)?)?\b/g, '$1 hours $2 minutes')
    .replace(/\b(?:an|1) hour and (?=[1-5]?\d\b)/g, '1 hour ')
    // "One hour fifteen"
    .replace(/\b(\d+) (hours?) (?:and )?([1-5]?\d)\b(?! ?(?:[:\d]|m|s|h|and\b|to\b|past\b))/g, '$1 $2 $3 minutes')
    .replace(new RegExp(`\\ba couple (?:of )?(${UNIT}|${LONGER})\\b`, 'g'), '2 $1')
    .replace(/\ba fortnight\b/g, '2 weeks')
    .replace(
      new RegExp(`(^|\\b(?:in|for|after|within|timer|and|of),? )an? (hour|minute|second|day|week|month|year)\\b`, 'g'),
      '$11 $2',
    )

/** The days we count ourselves, as a date: the next one of its name, "the 3rd", a feast. Two that could be meant: both. */
function days(text: string, now: number): Omit<Written, 'part'> {
  const today = midnightOf(now),
    out: Omit<Written, 'part'> = { text }
  const unsure = (why: Why, ...could: number[]) => {
    out.why ??= why
    out.days ??= could
    return ' '
  }
  const change = (what: RegExp, by: (...found: string[]) => string) => {
    out.text = out.text.replace(what, by)
  }
  for (const [name, month, day] of FEASTS)
    change(name, () => {
      const year = new Date(now).getUTCFullYear(),
        its = Date.UTC(year, month - 1, day)
      return isoOf(its < today ? Date.UTC(year + 1, month - 1, day) : its)
    })

  // 3/4 is March for one and April for the other. 25/12 is only one day.
  change(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g, (all, one, two, year) => {
    const [a, b] = [Number(one), Number(two)],
      y = year ? Number(year.length === 2 ? `20${year}` : year) : new Date(now).getUTCFullYear(),
      at = (month: number, day: number) => {
        const its = Date.UTC(y, month - 1, day)
        return its < today && !year ? Date.UTC(y + 1, month - 1, day) : its
      }
    if (!a || !b || (a > 12 && b > 12) || a > 31 || b > 31) return all
    if (a === b || a > 12) return isoOf(at(b, a))
    return b > 12 ? isoOf(at(a, b)) : unsure('which-day', at(b, a), at(a, b))
  })

  // "Friday the 17th", "Friday, 17 October": the date counts, and has to be a Friday.
  change(
    new RegExp(
      `\\b(${DAY}),? (?=(?:the )?\\d{1,2}(?:st|nd|rd|th)\\b|\\d{1,2} ${MONTH}\\b|${MONTH} (?:the )?\\d|\\d{4}-)`,
      'g',
    ),
    (_, day) => {
      out.weekday = DAYS.indexOf(day)
      return ''
    },
  )
  // "Next month on the 5th", "the 5th of next month".
  change(
    /\bnext month,?(?: on)? the (\d{1,2})(?:st|nd|rd|th)\b|\b(?:the )?(\d{1,2})(?:st|nd|rd|th) of next month\b/g,
    (_, one, two) => {
      const its = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() + 1, Number(one ?? two))
      return new Date(its).getUTCDate() === Number(one ?? two) ? isoOf(its) : unsure('no-such-time')
    },
  )
  // "The 3rd", with no month: the next one there is.
  change(
    new RegExp(`(?<!${MONTH} )\\b(?:the )?(\\d{1,2})(?:st|nd|rd|th)\\b(?! (?:of )?${MONTH}\\b)${ENDS}`, 'g'),
    (all, nth) => {
      const day = Number(nth),
        [year, month] = [new Date(now).getUTCFullYear(), new Date(now).getUTCMonth()],
        here = Date.UTC(year, month, day),
        next = Date.UTC(year, month + 1, day),
        isThere = (its: number) => new Date(its).getUTCDate() === day
      if (here === today) return unsure('which-day', here, next)
      if (here > today && isThere(here)) return isoOf(here)
      return here <= today && isThere(next) ? isoOf(next) : unsure('no-such-time')
    },
  )
  change(new RegExp(`\\b(${MONTH}) the (\\d)`, 'g'), (_, month, day) => `${month} ${day}`)

  const coming = (day: string) => today + ((DAYS.indexOf(day) - weekdayOf(today) + 7) % 7 || 7) * DAY_MS,
    /** Monday to Sunday, the week after this one. */
    nextWeeks = (day: string) => today + (7 - ((weekdayOf(today) + 6) % 7) + ((DAYS.indexOf(day) + 6) % 7)) * DAY_MS
  change(new RegExp(`\\b(${DAY})(?: of)? next week\\b|\\bnext week(?: on)? (${DAY})\\b`, 'g'), (_, one, two) =>
    isoOf(nextWeeks(one ?? two!)),
  )
  change(new RegExp(`\\b(?:a|1) week (?:from|on|after) (${DAY})\\b|\\b(${DAY}) week\\b`, 'g'), (_, one, two) =>
    isoOf(coming(one ?? two!) + 7 * DAY_MS),
  )
  change(new RegExp(`\\b(\\d) weeks (?:from|on|after) (${DAY})\\b`, 'g'), (_, weeks, day) =>
    isoOf(coming(day!) + Number(weeks) * 7 * DAY_MS),
  )
  change(/\b(?:end|last day) of (?:the|this) month\b/g, () =>
    isoOf(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() + 1, 0)),
  )
  change(/\b(?:a|1) week (?:from )?(today|tomorrow)\b/g, (_, day) => isoOf(today + (day === 'today' ? 7 : 8) * DAY_MS))
  change(new RegExp(`\\bnext (${DAY})\\b`, 'g'), (_, day) => {
    const [soon, after] = [coming(day), nextWeeks(day)]
    return soon === after ? isoOf(soon) : unsure('which-day', soon, after)
  })
  change(new RegExp(`\\b(this |this coming |the coming )?(${DAY})\\b`, 'g'), (_, near, day) => {
    const isToday = DAYS.indexOf(day) === weekdayOf(today)
    if (isToday && near !== 'this ') return unsure('which-day', today, today + 7 * DAY_MS)
    return isoOf(isToday ? today : coming(day))
  })
  change(/\b(?:(?:at|on|this|next) )?(?:the )?weekend\b/g, () =>
    unsure('which-day', coming('saturday'), coming('sunday')),
  )
  change(/\bnext (?:week|month|year)\b|\bend of the (?:day|week|month|year)\b|\bthis (?:week|month|year)\b/g, () =>
    unsure('which-day'),
  )
  return out
}

/** `now` is what the clock on their wall says, counted as if it hung in Greenwich. So a day always has 24 hours here. */
export function inDigits(said: string, now: number): Written {
  let text = noTimes(said)
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/["“”]/g, ' ')
    // How people type.
    .replace(/\b(?:2moro|2morrow|tmrw|tmr|tomoro|tommorow|tommorrow|tomorow)\b/g, 'tomorrow')
    .replace(/\b(?:2nite|2night|tonite)\b/g, 'tonight')
    .replace(/\bnite\b/g, 'night')
    .replace(/\b(?:evry|ev)\b/g, 'every')
    .replace(/\b(\d{1,2})\.([0-5]\d)(?= ?(?:am|pm|in the|on|tomorrow|tonight|$))/g, '$1:$2')
    .replace(/\b(\d{1,2}(?::\d\d)?) ?ish\b/g, '$1')
    .replace(/\bin (?:like|about|around|roughly|maybe) /g, 'in ')
    .replace(/\b([ap])\.\s?m\b\.?/g, '$1m')
    .replace(/\s+/g, ' ')
  if (MOVES.test(text) && !NAMES_A_DATE.test(text)) return { text, why: 'which-day' }
  // "Sat" and "Sun" only where a day has to stand. "I sat next to her" is no Saturday.
  text = text.replace(
    /\b(?:(on|this|next|by|every|until) (mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)|(mon|tues|thurs?|fri|sat|sun)(?= (?:at )?\d))\b/g,
    (_, before?: string, short?: string, alone?: string) =>
      `${before ? `${before} ` : ''}${DAYS.find((day) => day.startsWith((short ?? alone)!.slice(0, 3)))}`,
  )
  text = lengths(counted(numbers(text)))
    // "Eight in the evening", with no "at".
    .replace(
      /(?<!\b(?:at|past|to) |[\d:])\b(\d{1,2}(?::\d\d)?)(?= (?:(?:in|at) (?:the )?)?(?:morning|afternoon|evening|night|tonight)\b)/g,
      'at $1',
    )
    .replace(/\b(\d{1,2}) hundred(?: hours)?\b/g, (_, hour: string) => `at ${hour.padStart(2, '0')}:00`)
    // 0600 and 1730, but never the year 2026.
    .replace(
      /\b(?:at )?([01]\d|2[0-3])([0-5]\d)\b(?! ?(?:-|\/))(?: hours\b)?/g,
      (all, hour: string, minutes: string, at: number, whole: string) =>
        all.startsWith('at') ||
        all.endsWith('hours') ||
        (!all.startsWith('20') && new RegExp(`(?:${DAY}|tomorrow|today) $`).test(whole.slice(0, at)))
          ? `at ${hour}:${minutes}`
          : all,
    )
  if (AGAIN.test(text)) return { text, isAgain: true }
  text = clocks(text)
  if (BESIDE.test(text)) return { text, why: 'beside-something' }
  if (VAGUE.test(text)) return { text, why: 'how-long' }

  let part: Part | undefined
  text = text
    .replace(/\btonight\b|\bthis (morning|afternoon|evening)\b/g, (_, its?: Part) => {
      part = its ?? 'night'
      return 'today'
    })
    .replace(
      /\b(?:(?:in|during) the |early |late |at )?(morning|afternoon|evening|night)\b/g,
      (all, its: Part, at: number, whole: string) => {
        // "Good evening" says nothing about when.
        if (/\bgood $/.test(whole.slice(0, at))) return all
        part ??= its
        return ' '
      },
    )
  return { part, ...days(text.replace(/\s+/g, ' ').trim(), now) }
}
