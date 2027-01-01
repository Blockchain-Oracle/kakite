// What somebody wrote to them, open. What they sign next is their answer: it stands under it with the line running, until it has become the card that waits for their yes.
import { isWorking, saidToJob } from '@kakite/core/kept/job'
import { newNote } from '@kakite/core/kept/thing'
import { leavesLetter, letterCalled } from '@kakite/core/inbox/which-letter'
import type { Thread } from '@kakite/core/inbox/thread'
import { lastOf, wordsIn } from '@kakite/core/inbox/who-wrote'
import { asFault } from '@kakite/core/faults'
import { use, useEffect, useEffectEvent, useState } from 'react'
import { asDeleted, type Making } from '../data/making.ts'
import { toJobs } from '../engine/jobs.ts'
import { useHint, useInFront, useShape } from '../frame/shape-context.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { toRead } from '../use/passes.ts'
import { useEngine } from '../use/provider.tsx'
import { useSave, useThings } from '../use/things.ts'
import { Line } from './line.tsx'
import { SignIt } from './sign-it.tsx'
import { useAsks } from './signed-answers.ts'
import { YourWords } from './words.tsx'

const SIGN_IT = 'Sign your answer',
  /** What's on the button, and it can be signed like every other. */ OTHERS = 'The others'

type Its = {
  thread: Thread
  /** All that came in, so they can name another one. */ others: readonly Thread[]
  pick: (at: number) => void
  /** To the list. With only one there's none. */ back: (() => void) | undefined
  wasRead: (thread: Thread) => void
  begun: ((job: string) => void) | undefined
  look: (job: string) => void
  done: () => void
}
/** Their answer. With `why` it couldn't be begun, and the words are still here. */
type Answer = { words: string; job?: string; why?: string; again?: () => void }

export function TheirLetter({ thread, others, pick, back, wasRead, begun, look, done }: Its) {
  const engine = useEngine(),
    save = useSave(),
    { inView } = useShape(),
    onPaper = use(AnswerOnPaper),
    { jobOf } = useThings(),
    [given, setGiven] = useState<Answer>(),
    job = jobOf(given?.job ?? ''),
    // They stopped it, so the letter is open again.
    answer = job?.stands === 'stopped' ? undefined : given,
    isBusy = answer !== undefined && !answer.why,
    isReady = isBusy && job !== undefined && !isWorking(job),
    { by } = lastOf(thread),
    words = wordsIn(thread)

  const opened = useEffectEvent(() => wasRead(thread)),
    shows = useEffectEvent(() => {
      if (job) look(job.id)
    })
  useEffect(() => opened(), [])
  useEffect(() => {
    if (isReady) shows()
  }, [isReady])
  useEffect(() => (given?.job ? inView(given.job) : undefined), [given?.job, inView])

  const stop = () => {
    if (job) void toJobs(engine, { do: 'stop', id: job.id }).catch(() => {})
  }
  const goes = async (its: string, begin: Making['begin'], note = newNote(its)) => {
    setGiven({ words: its })
    // Kept first, like everything they sign. Without internet it's only on this device, and that's enough.
    await save(note).catch(() => {})
    try {
      const id = await begin(its, { note: note.id, letter: { at: thread.at, thread: thread.id } })
      void save(asDeleted(note)).catch(() => {})
      begun?.(id)
      setGiven({ words: its, job: id })
    } catch (error) {
      setGiven({ words: its, why: asFault(error).says, again: () => void goes(its, begin, note) })
    }
  }
  const asks = useAsks(
    [
      ...(answer?.again ? [{ says: 'Try again', does: answer.again }] : []),
      ...(back && !isBusy ? [{ says: OTHERS, does: back }] : []),
    ],
    false,
  )
  useInFront({
    said: () => undefined,
    asks,
    heard: (said) => {
      if (isBusy) {
        if (saidToJob(said) !== 'stop') return undefined
        stop()
        return ''
      }
      const other = letterCalled(said, others, true),
        leaves = leavesLetter(said)
      if (other !== undefined) pick(other)
      else if (leaves === 'back' && back) back()
      else if (leaves) done()
      else return undefined
      return ''
    },
    ...(!isBusy && { answers: (its, begin) => void goes(its, begin) }),
  })
  useHint(isBusy ? undefined : SIGN_IT)
  return (
    <div className="reply hangs" data-goes={isBusy ? '' : undefined}>
      <article className="letter approval inbox" data-reads-ms={toRead(words)}>
        <div className="who">
          <PersonMark name={by.name} logo={thread.app} />
          <span>
            <b dir="auto">{by.name}</b>
            <small dir="auto">{[thread.about, alsoReads(thread)].filter(Boolean).join(' · ')}</small>
          </span>
        </div>
        <p className="theirs" dir="auto">
          {words}
        </p>
        <SignIt byRequest words={words} />
        {answer && <YourWords words={answer.words} isRead={isBusy} />}
        {isBusy && onPaper && <AtIt app={thread.app} says={`Your answer to ${by.name}`} stop={stop} />}
        {answer?.why ? (
          <Line isBeside says={answer.why} again={answer.again} />
        ) : (
          !isBusy && (
            <div className="inbox-foot">
              <p>{SIGN_IT}</p>
              {back && (
                <button type="button" className="dark" onClick={back}>
                  {OTHERS}
                </button>
              )}
            </div>
          )
        )}
      </article>
    </div>
  )
}

/** What it's at, and the way out of it. */
export const AtIt = ({ app, says, stop }: { app: string | undefined; says: string; stop: () => void }) => (
  <div className="job-foot" role="status">
    <span>
      <AppMark small app={app} name="" />
      {says}
    </span>
    <button type="button" onClick={stop}>
      Stop
    </button>
  </div>
)
/** Their answer only goes to whoever wrote it, so they should know that others read this too. */
const alsoReads = ({ others = 0 }: Thread) =>
  others ? `${others === 1 ? 'One more person' : `${others} more people`} got it` : undefined
