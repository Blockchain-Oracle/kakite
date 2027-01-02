// As long as something stands there, its buttons can be signed too.
import { pressedBy, type Asked } from '@kakite/core/sentence/pressed-by'
import { useInFront, type InFront } from '../frame/shape-context.ts'
import { useIsStill } from '../use/is-still.ts'

export type Signable = {
  says: string
  /** Said in other words than the ones on a button. */ hears?: (words: string) => boolean
  does: () => void
  /** It can't be taken back, so a signed one is read twice. */ isFinal?: boolean
}

/** For something that says more to the shape than its buttons. Only one thing is in front, so they go in there with the rest. */
export function useAsks(answers: readonly Signable[], isAsked: Asked): NonNullable<InFront['asks']> {
  const isStill = useIsStill(),
    buttons = answers.map(({ says }) => says)
  return {
    isStill,
    answers: answers.map(({ says, hears, does, isFinal }, at) => ({
      is: says,
      press: says,
      hears: hears ?? ((words) => pressedBy(words, { buttons, isAsked }) === at),
      does,
      isLight: !isFinal,
    })),
  }
}
/** `isAsked`: what stands there is a question, so a plain "yes" answers it. */
export function useSignedAnswers(answers: readonly Signable[], isAsked: Asked) {
  const asks = useAsks(answers, isAsked)
  useInFront(answers.length ? { said: () => undefined, asks } : undefined)
}
