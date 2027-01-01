// "Open my calendar and Slack.": each order turns into what came of it. And what a name does that they've just taught it: “Good morning”, and under it all of that, done once so they see it.
import { keyCalled } from '@kakite/core/apps/app'
import { isDueKind } from '@kakite/core/kept/due'
import type { Store } from '@kakite/core/store'
import { Check, Smile, StickyNote } from 'lucide-react'
import { use } from 'react'
import type { Row, SeveralNow } from '../engine/does.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { AppMark } from '../parts/app-mark.tsx'
import { Thing } from '../parts/thing.tsx'
import type { Timed } from '../use/due.ts'
import { usePasses } from '../use/passes.ts'
import { useStore } from '../use/store.ts'
import { saysSet } from './due-runs.tsx'
import { DuePicture } from './due.tsx'
import { WAITS_MS } from './line.tsx'
import { useSignedAnswers } from './signed-answers.ts'

/** It's all done, and they only look at it. */
const SEEN_MS = 8_000

export function Several({ its, done }: { its: Store<SeveralNow>; done: () => void }) {
  const { rows, taught, tries } = useStore(its),
    onPaper = use(AnswerOnPaper),
    isBusy = !tries && rows.some(({ is }) => is === 'waits' || is === 'now'),
    waitsForThem = Boolean(tries) || rows.some(({ link }) => link)
  usePasses(isBusy || onPaper ? undefined : waitsForThem ? WAITS_MS : SEEN_MS, done)
  useSignedAnswers(
    [
      ...(tries ? [{ says: 'Try it', does: tries }] : []),
      ...(taught
        ? [
            {
              says: 'Undo',
              does: () => {
                done()
                taught.undo()
              },
            },
          ]
        : []),
    ],
    false,
  )
  return (
    <div className="reply job does" role="status" data-goes={isBusy ? '' : undefined}>
      <div className="job-parts">
        {taught && (
          <Thing
            picture={<Smile size={25} aria-hidden />}
            says={`“${taught.name}”`}
            small="You sign it, and this happens:"
            undo={() => {
              done()
              taught.undo()
            }}
          />
        )}
        {rows.map((row, i) => (
          <One key={i} row={row} />
        ))}
      </div>
      {taught && isBusy && (
        <div className="job-foot">
          <span>Trying it once</span>
        </div>
      )}
      {tries && (
        <div className="gap">
          <button type="button" className="dark white" onClick={tries}>
            Try it
          </button>
        </div>
      )}
    </div>
  )
}

const withoutStop = (says: string) => says.replace(/\.$/, '')
function One({ row }: { row: Row }) {
  const { words, is, says = '', link, undo } = row,
    due = row.kept && isDueKind(row.kept) ? (row.kept as unknown as Timed) : undefined
  return (
    <div className="job-part" data-is={is === 'missed' || is === 'gone' ? 'did' : is}>
      {is === 'waits' || is === 'now' ? (
        <p className="part-says" dir="auto">
          <span>{words}</span>
        </p>
      ) : (
        <Thing
          picture={<Picture row={row} />}
          {...(is === 'missed'
            ? { says: withoutStop(words), small: says }
            : link
              ? { says, small: 'Press it, and it opens' }
              : due
                ? saysSet(due, Date.parse(due.madeAt))
                : { says: withoutStop(says) })}
          {...(is === 'gone' && { small: 'Taken back' })}
          is={is === 'did' ? undefined : is}
          link={link}
          undo={undo}
        />
      )}
    </div>
  )
}
function Picture({ row: { kept, app } }: { row: Row }) {
  if (kept && isDueKind(kept)) return <DuePicture one={kept as unknown as Timed} />
  if (kept?.kind === 'note') return <StickyNote size={24} aria-hidden />
  return app ? <AppMark app={keyCalled(app)} name={app} /> : <Check size={24} aria-hidden />
}
