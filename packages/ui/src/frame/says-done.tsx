// How the window shows what a plain rule did: a short line with its Undo, a question with its choices, or the clock that was just set.
import { isDueKind } from '@kakite/core/kept/due'
import { isRoutine } from '@kakite/core/kept/routine'
import type { ReactNode } from 'react'
import type { Shows, Way } from '../engine/say.ts'
import type { useNote } from '../use/note.ts'
import { FindsTime } from '../moments/finds-time.tsx'
import { InForm } from '../moments/form.tsx'
import { Attached } from '../moments/papers.tsx'
import { NotedDown } from '../moments/words.tsx'
import { JustSet } from '../moments/due-runs.tsx'
import { GoesOn } from '../moments/goes-on.tsx'
import { Heap } from '../moments/heap.tsx'
import { Inbox } from '../moments/inbox.tsx'
import { JobIn } from '../moments/job.tsx'
import { LetterFrom } from '../moments/letter-from.tsx'
import { Line } from '../moments/line.tsx'
import { Several } from '../moments/several.tsx'
import { TheirCode } from '../moments/their-code.tsx'
import { ToConnect } from '../moments/to-connect.tsx'
import { WhichFile } from '../moments/which-file.tsx'
import { YourDay } from '../moments/your-day.tsx'

export function showsInWindow(
  words: string,
  say: (answer: ReactNode) => void,
  tell: ReturnType<typeof useNote>,
): Shows {
  const close = () => say(null),
    look = (job: string) => say(<JobIn key={job} id={job} done={close} />),
    asks = (says: string, choices: readonly Way[]) =>
      say(
        <Line
          key={says}
          says={says}
          acts={choices.map((one) => ({ ...one, does: () => (close(), one.does()) }))}
          stays="waits"
          gone={close}
        />,
      )
  return {
    several: (its) => say(<Several its={its} done={close} />),
    inbox: (its, asked) => say(<Inbox its={its} words={asked} look={look} done={close} />),
    letter: (its, asked) => say(<LetterFrom its={its} words={asked} look={look} done={close} />),
    heap: (its, asked) => say(<Heap its={its} words={asked} done={close} />),
    papers: (its, asked) => say(<Attached its={its} words={asked} look={look} done={close} />),
    day: (its, asked) => say(<YourDay its={its} words={asked} done={close} />),
    times: (its, asked) => say(<FindsTime its={its} words={asked} done={close} />),
    form: () => say(<InForm done={close} />),
    connects: (says, app) => say(<ToConnect says={says} app={app} done={close} />),
    asks,
    file: (its) => say(<WhichFile its={its} done={close} />),
    did: (says, undo, more) => {
      close()
      tell({ words: says, ...(undo && { undo }), ...(more && { act: more }) })
    },
    code: (ways) => say(<TheirCode ways={ways} done={close} />),
    tells: (says, way) => {
      if (way) return asks(says, [way])
      close()
      tell({ words: says })
    },
    kept: (one, undo) =>
      say(
        isDueKind(one) || isRoutine(one) ? (
          <JustSet one={one} undo={undo} done={close} />
        ) : (
          <NotedDown words={one.words} done={close} />
        ),
      ),
    goesOn: (id, why) => say(<GoesOn key={`${id} ${why}`} id={id} why={why} look={look} done={close} />),
  }
}
