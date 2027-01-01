// "Sign or type a change", at the lower edge of You: "Make the letters bigger." It goes the same way as everything else you say.
import { useState } from 'react'
import { useDesk } from '../frame/desk.tsx'
import { useShape } from '../frame/shape-context.ts'
import { SignOrType } from '../parts/sign-or-type.tsx'

export function YouChange() {
  const { keep } = useShape(),
    { start, hold, active } = useDesk(),
    [words, setWords] = useState('')
  return (
    <SignOrType
      className="you-change"
      data-takes=""
      says="Sign or type a change"
      signs="Sign a change"
      sign={start}
      isBusy={active && !words}
      words={words}
      change={(next) => {
        hold()
        setWords(next)
      }}
      go={() => {
        void keep(words.trim(), { typed: true })
        setWords('')
      }}
    />
  )
}
