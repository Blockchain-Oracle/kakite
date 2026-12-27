/** Something asked of them in a call, made into a reminder. */
export const REMINDER_EFFORT = 'low'
export const REMINDER_TIMEOUT_MS = 15_000
export const REMINDER_MAX_TOKENS = 3_000
/** Days written out for the model, so "Friday" is looked up and never worked out. */
export const DAYS_AHEAD = 21

/** Finding something out searches the web, which takes longer. */
export const FIND_EFFORT = 'low'
export const FIND_TIMEOUT_MS = 45_000
export const FIND_MAX_TOKENS = 4_000
/** How often the growing answer is sent on. */
export const FIND_EVERY_MS = 90
export const MOST_SOURCES = 4

/** A reminder with no time is for the whole day, and comes at this hour. */
export const ALL_DAY_HOUR = 9
export const EVENT_MINUTES = 60
/** An event rings this long before it starts. */
export const EVENT_ALERT_MINUTES = 30
