// Which day it's on, for the small calendar leaf beside it. It's read from what really went to the app. What the brain says about it, "Saturday at 7", could be another Saturday.
import { momentThere } from '@kakite/core/zones'

const A_DAY = /^\d{4}-\d{2}-\d{2}$/,
  A_MOMENT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/,
  HAS_ITS_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/,
  /** What apps call the time something is at. Until when it goes isn't that. */ IS_IT =
    /start|begin|due|when|date|time/i,
  ISNT_IT = /end|until|finish|created|updated|min|max/i,
  /** And this is. */ IS_ITS_END = /end|until|finish/i,
  A_ZONE = /zone/i,
  WHOLE_DAY = /^is_?all_?day$/i,
  /** "start": {"dateTime": …}, and no deeper. */ DEEPEST = 2

type Named = { name: string; is: string }
const textsIn = (args: Record<string, unknown>, before = '', deep = 0): Named[] =>
  Object.entries(args).flatMap(([name, is]) =>
    typeof is === 'string'
      ? [{ name: `${before}${name}`, is: is.trim() }]
      : is && typeof is === 'object' && !Array.isArray(is) && deep < DEEPEST
        ? textsIn(is as Record<string, unknown>, `${before}${name} `, deep + 1)
        : [],
  )
const isZone = (name: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: name }))
  } catch {
    return false
  }
}

/** "2027-01-02" stays that day. Anything else is that moment, by the clock there when it doesn't say by which. */
export function momentIn(is: string, zone: string): string | undefined {
  if (A_DAY.test(is)) return is
  const at = HAS_ITS_ZONE.test(is) ? new Date(is) : isZone(zone) ? momentThere(is, zone) : undefined
  return at && !Number.isNaN(at.getTime()) ? at.toISOString() : undefined
}
const isWholeDay = (args: Record<string, unknown>) =>
  Object.entries(args).some(([name, is]) => WHOLE_DAY.test(name) && is === true)
/** A day, "2027-01-02", or a moment. Nothing when it says none, or several and not which. */
export function whenIn(args: Record<string, unknown>, zone: string): string | undefined {
  const all = textsIn(args),
    its = all.filter(
      ({ name, is }) => IS_IT.test(name) && !ISNT_IT.test(name) && (A_DAY.test(is) || A_MOMENT.test(is)),
    ),
    [one] = its
  if (!one || its.some(({ is }) => is !== one.is)) return undefined
  // Outlook has a switch for it, and midnight beside it.
  if (isWholeDay(args)) return one.is.slice(0, 10)
  return momentIn(one.is, all.find(({ name, is }) => A_ZONE.test(name) && isZone(is))?.is ?? zone)
}
/** The moment it's over, when it says one. A whole day has none. */
export function untilIn(args: Record<string, unknown>, zone: string): string | undefined {
  const all = textsIn(args),
    its = all.filter(({ name, is }) => IS_ITS_END.test(name) && A_MOMENT.test(is)),
    [one] = its
  if (!one || its.length > 1 || isWholeDay(args)) return undefined
  return momentIn(one.is, all.find(({ name, is }) => A_ZONE.test(name) && isZone(is))?.is ?? zone)
}
