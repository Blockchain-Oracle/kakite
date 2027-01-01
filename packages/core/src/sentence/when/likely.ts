// At seven: the morning for waking up, the evening for dinner. Which one does nobody have to ask about? One answer is certain, two are a question.
import type { Clock } from './clocks.ts'
import { midnightOf, type Part } from './words.ts'

export type For = 'timer' | 'alarm' | 'reminder' | 'calendar'
export const PART_HOURS: Record<Part, [from: number, to: number]> = {
  /** One in the morning is a time too. */ morning: [0, 12],
  afternoon: [12, 18],
  evening: [16, 24],
  night: [18, 28],
}
/** "In the morning", and nothing else said about when (Abu, 31 December). */
export const PART_AT: Record<Part, number> = { morning: 9, afternoon: 14, evening: 19, night: 21 }
/** Longer than this away, "wake me at 7" can't mean a nap. */
const NAP_MS = 4 * 3_600_000,
  DAY_BEGINS = 4
const WAKES = /\b(?:wake|get me up|get up)\b/,
  /** Which seven o'clock, said by what it's for. */
  IN_THE_MORNING = /\bbreakfast\b/,
  IN_THE_EVENING = /\b(?:dinner|supper|party|concert|cinema|movie|film|theat(?:er|re)|drinks)\b/,
  AT_ANY_HOUR = /\b(?:flight|fly|flying|plane|airport|train|bus|ferry|taxi)\b/

/** The hours a clock time could mean, on the 24 hour clock. 24 and more is the night after. One is certain, two is a question. */
export function hoursOf({ hour, isSure }: Clock, part: Part | undefined, said: string): number[] {
  if (isSure) {
    const [from, to] = part ? PART_HOURS[part] : [0, 28]
    return [hour, hour + 24].filter((one) => one >= from && one < to).slice(0, 1)
  }
  const [am, pm] = [hour % 12, (hour % 12) + 12]
  if (part)
    return [am, pm, am + 24].filter((one) => one >= PART_HOURS[part][0] && one < PART_HOURS[part][1]).slice(0, 2)
  if (IN_THE_MORNING.test(said)) return [am]
  if (IN_THE_EVENING.test(said) && pm >= 16) return [pm]
  return [am, pm]
}

/** Both are possible. Which one does nobody have to ask about? */
export function likelier(
  am: number,
  pm: number,
  kind: For | undefined,
  said: string,
  now: number,
  hasDay: boolean,
): number[] {
  const hour = new Date(am).getUTCHours(),
    both = [am, pm]
  if (hasDay && midnightOf(am) !== midnightOf(now)) {
    if (AT_ANY_HOUR.test(said)) return hour >= 9 ? [am] : both
    if (hour === 0) return [pm]
    if (kind === 'alarm') return hour >= DAY_BEGINS ? [am] : both
    return hour < 6 ? [pm] : hour >= 9 ? [am] : both
  }
  const first = Math.min(am, pm),
    isSmall = hour < DAY_BEGINS
  if (kind === 'alarm') {
    if (first === am) return isSmall ? both : [am]
    if (isSmall) return midnightOf(pm) === midnightOf(now) ? [pm] : both
    return WAKES.test(said) && pm - now > NAP_MS ? [am] : both
  }
  // The next one still to come today, if people are awake then.
  const today = both.filter((one) => midnightOf(one) === midnightOf(now)),
    waking = today.filter((one) => new Date(one).getUTCHours() >= 7)
  return waking.length && (waking.length === today.length || hour < DAY_BEGINS) ? [Math.min(...waking)] : both
}
