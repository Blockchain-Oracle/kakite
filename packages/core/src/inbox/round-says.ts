// What a question to several people is called where it lies: "Which evening?" over "Dinner at yours".
import { thingAskedIn } from '../day/into-calendar.ts'
import { listed } from '../listed.ts'
import { capital } from '../memory/until.ts'
import { wordsFor } from '../number-words.ts'
import { countOf, namesIn, type Round } from './round.ts'

const WHICH = /\b(?:which|what) \p{L}+\b/iu,
  MOST_LETTERS = 20,
  MINE = /\bat (?:mine|my (?:place|house|home|flat|apartment))\b|\b(?:come )?(?:over )?to (?:mine|my place)\b/i
/** "Which evening?", or the question itself when it's short enough to be read across the room. */
export function headOf({ words, asked }: Round) {
  const which = WHICH.exec(words)?.[0]
  if (which) return `${capital(which.toLowerCase())}?`
  const short = words
    .match(/[^.!?\n]+\?/g)
    ?.map((one) => one.trim())
    .findLast((one) => one.length <= MOST_LETTERS)
  return short ? capital(short) : `You asked ${wordsFor(asked.length)}`
}
/** "Dinner at yours", or who was asked. */
export function nameOfRound(round: Round) {
  const thing = thingAskedIn(round.words)
  return thing ? `${thing}${MINE.test(round.words) ? ' at yours' : ''}` : listed(namesIn(round))
}
/** "2 of 3 answered" */
export const answeredSays = (round: Round) => `${countOf(round)} answered`
