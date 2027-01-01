// A long text, or one in another language, before it's signed: short and in plain English, or all of it.
import { z } from 'zod'
import { MOST_TO_WRITE } from '../asking/writing.ts'

export const ToShorten = z.strictObject({
  words: z.string().trim().min(1).max(MOST_TO_WRITE),
  /** Nothing is left out. For a text in another language. */ whole: z.boolean(),
})
export type ToShorten = z.infer<typeof ToShorten>
export type Shortened = {
  /** In English. */ words: string
  /** The language it was in, when that wasn't English. */ language?: string
  /** Something in it tried to give Kakite an order. These are its first words. */ tried?: string
  /** There's a "not" in the text, and none in this. */ lostNot?: boolean
}
/** Three sentences come after 2 to 3 seconds. Four pages take longer. */
export const SHORT_WITHIN_MS = 30_000

const COMMON = new Set(
  'the a an and or but to of in on at for from with by is are was were be been am i you he she it we they me my your his her our their this that these those not no yes do does did have has had will would can could if when what who how please thanks thank hi hello dear so as about there here just more all because yet its isn aren wasn weren don doesn didn couldn wouldn shouldn ll ve get got going bring last time then than some very after before only other into out now know think need'.split(
    ' ',
  ),
)
/** Seen as often in other languages that are written with our letters. "No puedo ir" has a "no" in it, and isn't English. This list only makes it more careful: what isn't on it, the brain finds out. */
const ELSEWHERE = new Set(
  'el la los las un una unos es que en y de del por para con sin mi tu su yo él ella nos te me lo le les al muy más hoy no puedo puede quiero voy vamos hola gracias como cuando donde je il elle nous vous ils on ne pas et ou où est sont suis avec dans du des une ce cette ça oui non merci bonjour demain ich er sie wir ihr nicht kein keine und oder der das dem ein eine ist sind war mit für auf zu von im am bitte danke ja nein morgen heute kann kannst komme eu você ele ela nós não sim um uma as com em do da dos obrigado obrigada amanhã posso sono sei è siamo gli di che grazie ciao domani een het niet geen voor met ik jij wij zijn inte och jag är att det som på för med ikke og jeg bir bu ve değil ben evet hayır kwa nina hapana ndiyo asante'.split(
    ' ',
  ),
)
/** Enough of these in a text, and it's English. */
const SHARE = 0.18,
  TOO_FEW = 5
/** A guess that costs nothing, for whether the brain is needed at all. */
export function looksEnglish(text: string) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [],
    ours = words.filter((word) => /^\p{Script=Latin}+$/u.test(word)),
    isIn = (all: Set<string>) => words.filter((word) => all.has(word)).length,
    common = isIn(COMMON),
    only = words.filter((word) => COMMON.has(word) && !ELSEWHERE.has(word)).length
  if (ours.length < words.length * 0.8) return false
  // Whatever has more of another language in it than of ours isn't ours.
  if (words.some((word) => ELSEWHERE.has(word) && !COMMON.has(word)) && isIn(ELSEWHERE) > only) return false
  // One or two words can be a name, or "Friday?". With an accent and nothing English beside it, they aren't.
  return words.length < TOO_FEW ? common > 0 || !/\p{M}/u.test(text.normalize('NFD')) : common / words.length >= SHARE
}
