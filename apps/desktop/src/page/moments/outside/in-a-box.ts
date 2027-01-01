// A chat in another app, as the Mac sees it: a box with words in it, a button that sends them, and whose chat it is.
import type { Piece } from '@kakite/core/asking/seeing'
import type { Presses } from '@kakite/core/deeds/pressing'

type HowItIs = Awaited<ReturnType<Presses['how']>>
/** `becomes`: what they do there themselves, `after` so many looks. */
export function inABox({ app, to, words }: { app: string; to: string; words: string }, becomes?: HowItIs, after = 1) {
  let looked = 0
  const pieces: Piece[] = [
      { words: to, is: 'heading', at: [40, 20, 200, 20] },
      { words: 'Message', is: 'box', now: words, at: [48, 600, 900, 44] },
      { words: 'Send', is: 'button', at: [964, 600, 64, 44] },
    ],
    answers: { [Name in keyof Presses]?: unknown } = {
      begin: { app, run: 'run' },
      look: { app, changed: true, sees: { width: 1240, height: 686, isCut: false, title: app, pieces } },
      whole: { name: 'Send', is: 'button' },
      hold: { id: 'held', to, stood: [{ name: 'Message', words, goes: true }] },
      leaves: true,
      press: { is: 'there' },
    }
  return (name: keyof Presses) => {
    if (name !== 'how') return answers[name]
    looked += 1
    return becomes && looked > after ? becomes : 'ready'
  }
}
