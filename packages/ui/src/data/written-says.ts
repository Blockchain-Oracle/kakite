// What there is to say about words that were written out: what was left out of them, what they say in English, and which of two words was signed.
import type { Written } from '@kakite/core/asking/writing'
import { baseOf, isChecked, languageName } from '@kakite/core/languages'
import { eitherOf } from '@kakite/core/signing/second-reading'
import type { Engine } from '../engine/engine.ts'
import type { Signed } from '../engine/signed.ts'
import { toldOnce } from './told.ts'

/** What it left out of their words, to put back in. */
export const withoutThose = (left: string[]) => `Without ${left.map((its) => `“${its}”`).join(' and ')}.`
export const putBackIn = (left: string[]) => `Put ${left.map((its) => `“${its}”`).join(' and ')} back in.`

/** It's in another language, so it's said in English too. Once for each language: nobody has checked it. */
export const inEnglish = ({ language, english }: Pick<Written, 'language' | 'english'>) =>
  [
    language && !isChecked(language) && toldOnce(`unchecked:${baseOf(language)}`)
      ? `Nobody who reads ${languageName(language)} has checked mine yet.`
      : '',
    english ? `It says: ${english}` : '',
  ]
    .filter(Boolean)
    .join(' ')

/** With less signing left than this, in seconds, nothing is read a second time. */
const ENOUGH_TO_LOOK_AGAIN = 600
/** Kakite isn't sure of a word. Then what they signed is read once more, and only if that says something else there are two to pick from. `words`: what stands there by then. */
export async function whichWord(engine: Engine, film: Signed, words: () => string) {
  const { left } = await engine.signing.askLeft(),
    second = left > ENOUGH_TO_LOOK_AGAIN ? await film.makeSure() : ''
  return second ? eitherOf(film.words, second, words()) : undefined
}
