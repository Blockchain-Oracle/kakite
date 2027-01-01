// The few words people use to have a text changed. It's about the text then, never about the screen or the sound.
import { bareName } from '../../kept/thing.ts'

const HOW =
  '(?:short|long|warm|kind|friendli|nic|soft|simpl|plain|clear|strong|funni|calm)(?:er)|(?:more|less) (?:formal|friendly|polite|direct|serious|casual|personal)|in [a-z]+'
const CHANGE = new RegExp(
  `^(?:(?:no|ok|please|now) )*(?:(?:make|say|write) (?:it|that|this) )?(?:(?:a (?:bit|little)|much|even) )?(?:${HOW})(?: please)?$`,
)
export const isAChange = (words: string) => CHANGE.test(bareName(words))
