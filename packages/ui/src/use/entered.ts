// What they had put into their calendar along with an answer, and the way back out of it.
import { enteredFor, type About } from '@kakite/core/day/entered'
import { asFault } from '@kakite/core/faults'
import { bareName } from '@kakite/core/kept/thing'
import { saidToJob, type Step, type ToJobs } from '@kakite/core/kept/job'
import { useState } from 'react'
import { useToJobs } from './jobs.ts'
import { useNote } from './note.ts'
import { useThings } from './things.ts'

export type Entered = {
  step: Step
  /** Only while it's in there, and nobody takes it out already. */ undo: (() => void) | undefined
  again: () => void
  /** “Undo” and “Try again”, signed while it stands in front of them. Nothing, when it was about something else. */
  heard: (said: string) => '' | undefined
}
export function useEntered(about: About | undefined): Entered | undefined {
  const { jobs } = useThings(),
    toJobs = useToJobs(),
    tell = useNote(),
    [takesOut, setTakesOut] = useState<string>(),
    its = about && enteredFor(about, jobs)
  if (!its) return undefined
  const { job: id, step } = its,
    isMissed = step.stands === 'no',
    act = async (asked: ToJobs) => {
      setTakesOut(step.id)
      try {
        await toJobs(asked)
      } catch (error) {
        tell({ words: asFault(error).says })
      } finally {
        setTakesOut(undefined)
      }
    }
  const undo =
      step.stands === 'done' && step.canUndo && takesOut !== step.id
        ? () => void act({ do: 'undo', id, step: step.id })
        : undefined,
    again = () => void act({ do: 'say', id, words: `Try “${step.says}” again.` })
  return {
    step,
    undo,
    again,
    heard(said) {
      const does = saidToJob(said) === 'undo' ? undo : isMissed && bareName(said) === 'try again' ? again : undefined
      does?.()
      return does && ''
    },
  }
}
