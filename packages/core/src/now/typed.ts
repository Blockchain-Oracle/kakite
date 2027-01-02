// How much of a text they've typed by hand, and if it reads like sentences. Only numbers come in here, never a word.
// Counted the way the open source app Stop Typing does it: code, an address or keys that only move the cursor aren't writing.
import { TYPING } from './offers.ts'

/** What was typed since the last time. */
export type Typed = {
  /** Which box, by a number that only means something on this computer. */ box: number
  /** How many letters stand in it by now, if it says. */ length?: number | undefined
  letters: number
  /** Words that are finished: a space came after them, or a new line. */ words: number
  /** Numbers, full stops and everything else that isn't a letter. */ signs: number
  /** So often they took one out again. */ gone: number
}
type Text = Pick<Typed, 'letters' | 'words' | 'signs'> & {
  /** It was offered here, or they've signed here. */ hadIt: boolean
}

/** No more than that in it: what was there is sent or thrown away, and this is another text. */
const JUST_BEGUN = 12,
  MOST_TEXTS = 20,
  /** A word with its space. Five letters is the usual one in English. */ A_WORD = 6,
  /** There's a space at least this often. */ MOST_IN_A_WORD = 12,
  MOSTLY_LETTERS = 0.6

const fresh = (): Text => ({ letters: 0, words: 0, signs: 0, hadIt: false })
function isWriting({ letters, words, signs }: Text) {
  const all = letters + words + signs
  return words * MOST_IN_A_WORD >= all && letters >= all * MOSTLY_LETTERS
}

export function typedTexts() {
  const texts = new Map<number, Text>()
  const textIn = (box: number) => {
    const its = texts.get(box) ?? fresh()
    // The newest one stands last, so the oldest is forgotten first.
    texts.delete(box)
    texts.set(box, its)
    for (const old of [...texts.keys()].slice(0, -MOST_TEXTS)) texts.delete(old)
    return its
  }
  return {
    /** Says if it would fit to offer signing here, once they pause. */
    add({ box, length, letters, words, signs, gone }: Typed) {
      const its = textIn(box)
      if (length !== undefined && length <= JUST_BEGUN && its.letters + letters > JUST_BEGUN) {
        texts.set(box, fresh())
        return false
      }
      its.letters = Math.max(0, its.letters + letters - gone)
      its.words = Math.max(0, its.words + words - Math.round(gone / A_WORD))
      its.signs += signs
      return !its.hadIt && its.words >= TYPING.words && isWriting(its)
    },
    /** Not again in this text, whatever they do in it. */
    mark(box: number) {
      textIn(box).hadIt = true
    },
  }
}
