// A box that looks for something as they type. What's no order and answers nothing is looked for.
import type { Taker } from '../here.ts'

export const finds: Taker = ({ words }, { finds: box }) =>
  box && { is: 'finds', id: box.id, words: words.replace(/[.!?]+$/, '') }
