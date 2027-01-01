// How long something takes when nobody said it.
const HOUR_MS = 3_600_000,
  LONG = /\b(?:dinner|party|birthday|wedding|concert|opera|theat(?:er|re)|barbecue|picnic)\b/i,
  SOME = /\b(?:lunch|brunch|cinema|film|movie|game|match)\b/i
export const usuallyMs = (title: string) => (LONG.test(title) ? 3 : SOME.test(title) ? 1.5 : 1) * HOUR_MS
/** What it's called isn't clear yet, so it goes by the hour: an evening with somebody takes longer. */
const EVENING = 18
export const maybeMs = (hour: number) => (hour >= EVENING ? 3 : 2) * HOUR_MS
