// Everything that can be done with something they asked for: answer it, stop it, take it back. What goes wrong is said at the bottom.
import { asFault } from '@kakite/core/faults'
import type { Job, ToJobs } from '@kakite/core/kept/job'
import { useState } from 'react'
import { useToJobs } from '../use/jobs.ts'
import { useNote } from '../use/note.ts'

export type Does = ReturnType<typeof useJobDoes>
export function useJobDoes({ id }: Pick<Job, 'id'>) {
  const toJobs = useToJobs(),
    tell = useNote(),
    [busy, setBusy] = useState(false)
  const act = async (asked: ToJobs) => {
    setBusy(true)
    try {
      await toJobs(asked)
    } catch (error) {
      tell({ words: asFault(error).says })
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    say: (words: string) => act({ do: 'say', id, words }),
    stop: () => act({ do: 'stop', id }),
    goOn: () => act({ do: 'go on', id }),
    drop: () => act({ do: 'drop', id }),
    undo: (step?: string) => act({ do: 'undo', id, ...(step && { step }) }),
  }
}
