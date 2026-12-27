// A form wants a day in numbers, and "04/01/2027" is two different days depending on who reads it. This says which one it is.

const IN_NUMBERS = /^(\d{1,4})[/.\-\s](\d{1,2})[/.\-\s](\d{1,4})$/
const LAST_MONTH = 12

/** Which number is the day. The form says so, or the numbers can only be read one way. Otherwise nobody knows. */
function isDayFirst(first: number, second: number, label: string) {
  if (/d{1,2}\W?m{1,2}/i.test(label)) return true
  if (/m{1,2}\W?d{1,2}/i.test(label)) return false
  if (first > LAST_MONTH) return true
  return second > LAST_MONTH ? false : undefined
}

/** "January 4", for a box that says 04/01/2027. Nothing for anything that isn't a day in numbers, or could be two. */
export function dateInWords(text: string, label: string, language: string) {
  const [, a = '', b = '', c = ''] = text.trim().match(IN_NUMBERS) ?? []
  if (!a) return undefined
  const isYearFirst = a.length === 4
  const [one, two] = isYearFirst ? [Number(b), Number(c)] : [Number(a), Number(b)]
  const isDay = isYearFirst ? false : isDayFirst(one, two, label)
  if (isDay === undefined) return undefined
  const [day, month] = isDay ? [one, two] : [two, one]
  const date = new Date(Date.UTC(2024, month - 1, day))
  // The 31st of February is somebody's typing mistake, and not ours to read as March.
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined
  return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date)
}
