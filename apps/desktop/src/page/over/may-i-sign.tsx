// "Shall I sign it?", for a call and for what plays. They can't hear that somebody is talking, so it waits for them.
// Not now is only about this one. "Never in Zoom" comes after it, for five seconds.
import { LIMIT } from '@kakite/core/offers'
import { useState, type ReactNode } from 'react'
import { Question, undoes } from './question.tsx'

type Stage = 'ask' | 'declined' | 'never'
export function MayISign({
  name,
  why,
  says,
  yes,
  notNow,
  never,
  ...its
}: {
  icon: ReactNode
  /** From the Mac, with its shape already. */ isOwnIcon: boolean
  /** Of the app or the page. */ name: string
  why: string
  says: string
  yes: () => void
  /** The line is over, and nothing was chosen for good. */ notNow: () => void
  never: () => void
}) {
  const [stage, setStage] = useState<Stage>('ask'),
    more = { ...its, goesIn: LIMIT.declineMs }
  if (stage === 'never')
    return (
      <Question
        key={stage}
        {...more}
        gone={never}
        why="You can change it in You"
        says={`I won’t sign anything in ${name}.`}
        isWide
        answers={[undoes(notNow)]}
      />
    )
  if (stage === 'declined')
    return (
      <Question
        key={stage}
        {...more}
        gone={notNow}
        says="OK."
        answers={[{ says: `Never in ${name}`, does: () => setStage('never') }]}
      />
    )
  return (
    <Question
      {...its}
      why={why}
      says={says}
      gone={notNow}
      answers={[
        { says: 'Yes', does: yes, isMain: true },
        { says: 'Not now', does: () => setStage('declined') },
      ]}
    />
  )
}
