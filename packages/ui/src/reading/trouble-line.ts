import type { Language } from '@app/core/i18n'
import type { ReadingWords } from '@app/core/i18n/reading'
import { hardWordsIn } from '@app/core/reading/hard'
import type { Line } from '@app/core/reading/sentences'
import type { Failure } from '@app/core/signing/contract'

const DAY_IS_USED = new Set<Failure>(['your-day-used', 'day-used'])
const nextDay = (language: Language) => new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(new Date().setUTCHours(24, 0, 0, 0))

/** What went wrong, and what still works or when it starts again. */
export const troubleLine = (failure: Failure, language: Language, words: ReadingWords) => {
  const { what, fix } = words.trouble[failure]
  return `${what} ${DAY_IS_USED.has(failure) ? words.startsAgain.replace('{time}', nextDay(language)) : fix}`
}

export const hasDots = (lines: readonly Line[]) => lines.some(({ text }) => hardWordsIn(text).some(({ isHard }) => isHard))
/** What to trust, and what the dots are, if there are any. */
export const trustLine = (lines: Line[], { trust, dotted }: ReadingWords) => (hasDots(lines) ? `${trust} ${dotted}` : trust)
