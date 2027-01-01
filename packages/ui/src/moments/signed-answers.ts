// As long as something stands there, its buttons can be signed too.
import { pressedBy } from '@kakite/core/sentence/pressed-by'
import { useEffect, useRef } from 'react'
import { useInFront } from '../frame/shape-context.ts'

type Signable = {
  says: string
  does: () => void
  /** It can't be taken back, so a signed one is read twice. */ isFinal?: boolean
}

/** `isAsked`: what stands there is a question, so a plain "yes" answers it. */
export function useSignedAnswers(answers: readonly Signable[], isAsked: boolean) {
  const isThere = useRef(false)
  useEffect(() => {
    isThere.current = true
    return () => {
      isThere.current = false
    }
  }, [])
  const buttons = answers.map(({ says }) => says)
  useInFront(
    answers.length
      ? {
          said: () => undefined,
          asks: {
            isStill: () => isThere.current,
            answers: answers.map(({ says, does, isFinal }, at) => ({
              is: says,
              press: says,
              hears: (words) => pressedBy(words, { buttons, isAsked }) === at,
              does,
              isLight: !isFinal,
            })),
          },
        }
      : undefined,
  )
}
