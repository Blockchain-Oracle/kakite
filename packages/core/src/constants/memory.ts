/** How many lines go along with one question. More than a person would call to mind, and few enough to read. */
export const MOST_LINES_SENT = 12
/** When those weren't enough, it looks once more. */
export const MOST_LINES_BACK = 24
/** Kept lines. The oldest moments make room; people, promises and dates stay. */
export const MOST_LINES_KEPT = 4_000
export const LONGEST_LINE = 300
/** From one thing they did, only what will matter later. */
export const MOST_NEW_LINES = 5
/** An hour of talk leaves more than one sentence does. */
export const MOST_FROM_CALL = 8
export const MOST_WORDS_BACK = 8
/** Two people in one message are being talked about. Ten names are a list. */
export const MOST_PEOPLE = 3

/** They may take it out again, and then it never happened. */
export const REMEMBERS_AFTER_MS = 12_000
/** "Thank you!" by itself is nothing to look back on. */
export const FEWEST_WORDS_KEPT = 4
export const KEEP_TIMEOUT_MS = 20_000
export const KEEP_MAX_TOKENS = 3_000
