// What a job did and what it’s doing, step by step, and what they can press for it: Stop, Undo, Go on, its answers.
import { asFault } from '@kakite/core/faults'
import { didOf, failedIn, isOpen, newestOf, undoTargets, type Job, type Step, type ToJobs } from '@kakite/core/kept/job'
import { goesOnLater, jobLine } from '@kakite/core/kept/job-line'
import { readFailed } from '@kakite/core/kept/outcome'
import { Check, CircleHelp, Clock, ExternalLink, ShieldCheck, Undo2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CONNECT } from '../frame/connect.tsx'
import { besideRows, needsThem, toSign } from './job.tsx'
import { AppName } from '../parts/app-mark.tsx'
import { Copy } from '../parts/copy.tsx'
import { Go } from '../parts/which-window.tsx'
import { useToJobs } from '../use/jobs.ts'
import { useNote } from '../use/note.ts'
import { useThings } from '../use/things.ts'
import { SignIt } from './sign-it.tsx'
import { Tiles } from '../parts/pick.tsx'
import { tileOf, useTiles } from './which.tsx'

/** Of a long one only so many at first, so Stop never leaves the screen. */
const MOST_SHOWN = 4

/** Everything that can be done with one. What goes wrong is said at the bottom. */
export function useDoes({ id }: Pick<Job, 'id'>) {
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

const MARKS: Record<Step['stands'], ReactNode> = {
  doing: <span className="spinner" aria-label="Doing it" />,
  done: <Check className="yes" size={19} aria-label="Done" />,
  no: <X size={18} aria-label="It didn’t work" />,
  unsure: <CircleHelp size={18} aria-label="I’m not sure" />,
  waits: <Clock size={18} aria-label="It waits" />,
  undone: <Undo2 size={18} aria-label="Taken back" />,
}

/** While it goes on, everything it does. Afterwards only what it changed. */
export function Steps({
  job,
  undo,
  isPage = false,
  earlier = false,
}: {
  job: Job
  earlier?: boolean
  undo?: ((step: string) => void) | undefined
  /** There's room for all of it. */ isPage?: boolean
}) {
  const [isWhole, setIsWhole] = useState(isPage),
    steps = earlier ? job.steps.slice(0, job.since ?? 0) : newestOf(job)
  const failed = new Set([
    ...failedIn({ steps }),
    ...steps.filter((step) => step.stands === 'unsure' || readFailed(step)),
  ])
  const did = new Set([...didOf({ steps }), ...failed]),
    all =
      !earlier && job.stands === 'going'
        ? steps.filter((step) => !step.dropped)
        : steps.filter((step) => did.has(step) || step.warns || (goesOnLater(job) && step.stands === 'waits'))
  // Keep problems and every eligible Undo target in sight.
  const pinned = new Set([...failed, ...undoTargets({ steps })])
  const rest = all
    .filter((step) => !pinned.has(step))
    .toReversed()
    .slice(0, Math.max(0, MOST_SHOWN - pinned.size))
  const shown = isWhole ? all : all.filter((step) => pinned.has(step) || rest.includes(step))
  const more = all.length - shown.length
  if (!all.length) return null
  const list = (
    <ul className="steps">
      {more > 0 && (
        <li className="before">
          <button type="button" onClick={() => setIsWhole(true)}>
            Show all {all.length}
          </button>
        </li>
      )}
      {shown.map(({ id, says, stands, looks, app, logo, account, link, canUndo: can, card, warns }) =>
        warns ? (
          <Warned key={id} says={says} words={warns} />
        ) : (
          <li key={id} data-stands={stands}>
            {MARKS[stands]}
            <span>
              {looks && app && stands === 'doing' ? (
                <>
                  Looking in <AppName name={app} logo={logo} />
                  {account && (
                    <>
                      {' '}
                      · <bdi>{account}</bdi>
                    </>
                  )}
                </>
              ) : (
                <>
                  {stands === 'unsure' ? 'Unconfirmed · ' : stands === 'no' ? 'Failed · ' : ''}
                  {says}
                  {app && (
                    <>
                      {' '}
                      <small>
                        <AppName name={app} logo={logo} />
                        {account && (
                          <>
                            {' '}
                            · <bdi>{account}</bdi>
                          </>
                        )}
                      </small>
                    </>
                  )}
                </>
              )}
            </span>
            {link?.startsWith('https://') && (
              <a href={link} target="_blank" rel="noreferrer" aria-label={`Open “${says}”`}>
                <ExternalLink size={18} aria-hidden />
              </a>
            )}
            {card && stands === 'waits' && <Go to={['home', card]}>Look</Go>}
            {!isOpen(job) && can && stands === 'done' && undo && (
              <button
                type="button"
                aria-label={`Undo “${says}”${account ? ' in ' + account : ''}`}
                onClick={() => undo(id)}
              >
                <Undo2 size={18} aria-hidden />
              </button>
            )}
          </li>
        ),
      )}
    </ul>
  )
  // The server keeps one boundary for the newest question. Never attribute
  // an older change to an individual exchange when its boundary is unknown.
  return earlier ? (
    <>
      <h2>Earlier actions</h2>
      <div className="says-so job earlier-actions">{list}</div>
    </>
  ) : (
    list
  )
}

/** Somebody else's words that tried to give Kakite orders. They're only shown, as what they are. */
function Warned({ says, words }: { says: string; words: string }) {
  const [isShown, setIsShown] = useState(false)
  return (
    <li className="warned">
      <ShieldCheck className="yes" size={19} aria-hidden />
      <span>{says}</span>
      <button type="button" aria-expanded={isShown} onClick={() => setIsShown(!isShown)}>
        {isShown ? 'Hide' : 'Show me'}
      </button>
      {isShown && <q dir="auto">{words}</q>}
    </li>
  )
}

const WITHOUT = 'Do it without that app.',
  MORE = 'Tell me more'
/** What can be pressed. The first one is what most people want then. */
export function Presses({
  job,
  stays,
  isPage,
}: {
  job: Job
  isPage?: boolean
  /** What else there is, where it's shown. */ stays?: ReactNode
}) {
  const { stands, question, needs, again, next = [], says } = job,
    { busy, say, stop, undo, goOn } = useDoes(job),
    { cards, files } = useThings(),
    made = besideRows(job, files)
  const tiles = useTiles(job)
  const showAll = isPage && !isOpen(job) && undoTargets({ steps: job.steps }).length > 1
  const itsWords = toSign(job),
    its = cards.filter(({ group, stands: how }) => group === job.id && (how === 'waiting' || how === 'not-sent'))
  return (
    <div className="gap">
      {tiles && <Tiles of={tiles.map(tileOf)} pick={(one) => !busy && void say(one)} />}
      {(tiles ? [] : question?.choices)?.map((one, i) => (
        <button
          key={one}
          type="button"
          className={i ? 'dark' : 'dark white'}
          disabled={busy}
          onClick={() => void say(one)}
        >
          {one}
        </button>
      ))}
      {needs && (
        <>
          <Go
            className="dark white"
            to={['apps', ...(needs.app.startsWith('own_') && needs.id ? [needs.id] : [CONNECT, needs.app])]}
          >
            {needs.id ? 'Sign in to ' : 'Connect '}
            <AppName name={needs.name} logo={needs.app.startsWith('own_') ? undefined : needs.app} />
          </Go>
          <button type="button" className="dark" disabled={busy} onClick={() => void say(WITHOUT)}>
            Without it
          </button>
        </>
      )}
      {its[0] && stands !== 'going' && (
        <Go className="dark white" to={['home', its[0].id]}>
          {its.length > 1 ? `Look at the ${its.length}` : 'Look at it'}
        </Go>
      )}
      {made[0] && (
        <Go className="dark white" to={['library', made[0].id]}>
          {made.length === 1 ? 'See it' : 'See them'}
        </Go>
      )}
      {again && (
        <button type="button" className="dark white" disabled={busy} onClick={() => void goOn()}>
          {stands === 'stuck' && didOf(job).length ? 'Go on' : 'Try again'}
        </button>
      )}
      {next.map((one, i) => (
        <button
          key={one}
          type="button"
          className={i || its[0] || made[0] ? 'dark' : 'dark white'}
          disabled={busy}
          onClick={() => void say(one)}
        >
          {one}
        </button>
      ))}
      {isOpen(job) && (
        <button type="button" className="dark" disabled={busy} onClick={() => void stop()}>
          Stop
        </button>
      )}
      {showAll && (
        <button type="button" className="dark" disabled={busy} onClick={() => void undo()}>
          <Undo2 size={16} aria-hidden />
          Undo all changes
        </button>
      )}
      {stands === 'done' && !next.length && Boolean(job.links?.length || job.looked?.length) && (
        <button type="button" className="dark" disabled={busy} onClick={() => void say(MORE)}>
          {MORE}
        </button>
      )}
      {stands === 'done' && says && !job.rows && !didOf({ steps: newestOf(job) }).length && (
        <Copy className="dark" words={jobLine(job)} />
      )}
      {!isPage && itsWords && <SignIt words={itsWords} isExact={needsThem(job)} />}
      {stays}
    </div>
  )
}
