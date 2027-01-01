// How the window shows what a plain rule did: a short line with its Undo, a question with its choices, or the clock that was just set.
import { isDueKind } from '@kakite/core/kept/due'
import { isRoutine } from '@kakite/core/kept/routine'
import type { ReactNode } from 'react'
import type { Shows } from '../engine/say.ts'
import { Reply } from '../parts/reply.tsx'
import type { useNote } from '../use/note.ts'
import { NotedDown } from '../moments/words.tsx'
import { JustSet } from '../moments/due-runs.tsx'
import { GoesOn } from '../moments/goes-on.tsx'
import { JobIn } from '../moments/job.tsx'
import { Several } from '../moments/several.tsx'

export function showsInWindow(
  words: string,
  say: (answer: ReactNode) => void,
  tell: ReturnType<typeof useNote>,
): Shows {
  const close = () => say(null),
    asks = (says: string, choices: { says: string; does: () => void }[]) =>
      say(
        <Reply
          small={words}
          done={close}
          more={
            <div className="gap">
              {choices.map(({ says: its, does }) => (
                <button
                  key={its}
                  type="button"
                  className="dark white"
                  onClick={() => {
                    close()
                    does()
                  }}
                >
                  {its}
                </button>
              ))}
            </div>
          }
        >
          {says}
        </Reply>,
      )
  return {
    several: (its) => say(<Several its={its} done={close} />),
    asks,
    did: (says, undo) => {
      close()
      tell({ words: says, ...(undo && { undo }) })
    },
    tells: (says, to) => {
      if (to) return asks(says, [{ says: to.says, does: () => void window.open(to.href, '_blank', 'noopener') }])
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
    goesOn: (id, why) =>
      say(
        <GoesOn
          key={`${id} ${why}`}
          id={id}
          why={why}
          look={(job) => say(<JobIn key={job} id={job} done={close} />)}
          done={close}
        />,
      ),
  }
}
