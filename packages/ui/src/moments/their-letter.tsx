// What somebody wrote to them, open. What they sign next is their answer: it stands under it with the line running, until it has become the card that waits for their yes.
import { saidToJob } from '@kakite/core/kept/job'
import { leavesLetter, letterCalled } from '@kakite/core/inbox/which-letter'
import type { Thread } from '@kakite/core/inbox/thread'
import { openIn } from '@kakite/core/inbox/says'
import { lastOf, whoIn } from '@kakite/core/inbox/who-wrote'
import { use, useEffect, useEffectEvent, type ReactNode } from 'react'
import { useHint, useInFront } from '../frame/shape-context.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { useEntered } from '../use/entered.ts'
import { toRead } from '../use/passes.ts'
import { useAnswers, type Answer } from './answers.ts'
import { useAttachedTo } from './attached-to.tsx'
import { DayBeside } from './day-beside.tsx'
import { Line } from './line.tsx'
import { useOffered } from './offered.tsx'
import { SignIt, SignsItself } from './sign-it.tsx'
import { useAsks } from './signed-answers.ts'
import { YourWords } from './words.tsx'

export const SIGN_IT = 'Sign your answer'
const /** What's on the button, and it can be signed like every other. */ OTHERS = 'The others'

type Its = {
  thread: Thread
  /** All that came in, so they can name another one. */ others: readonly Thread[]
  pick: (at: number) => void
  /** To the list. With only one there's none. */ back: (() => void) | undefined
  wasRead: (thread: Thread) => void
  begun: ((job: string) => void) | undefined
  look: (job: string) => void
  done: () => void
  /** They've pressed “Sign it to me” already. */ signs?: boolean | undefined
}

export function TheirLetter(its: Its) {
  const attached = useAttachedTo(its.thread, its.begun)
  if (attached.opened) return attached.opened
  // Somebody signed it to them the first time it stood here.
  return <Opened {...its} signs={its.signs && !attached.wasOpen} attached={attached} />
}

type Attached = Pick<ReturnType<typeof useAttachedTo>, 'asks' | 'row'>
function Opened({
  thread,
  others,
  pick,
  back,
  wasRead,
  begun,
  look,
  done,
  signs,
  attached,
}: Its & { attached: Attached }) {
  const answers = useAnswers(begun),
    answer = answers.of(thread),
    // Ready, it's still here for the moment until the card takes its place.
    isBusy = answer !== undefined && !answer.why,
    isReady = isBusy && !answer.isBusy,
    entered = useEntered({ thread }),
    offered = useOffered(thread, {
      said: answer?.words,
      isBusy,
      pick: (said, of) => answers.picks(thread, said, of),
    })
  const opened = useEffectEvent(() => wasRead(thread)),
    shows = useEffectEvent(() => {
      if (answer?.its) look(answer.its.id)
    }),
    stop = () => answers.stop(thread)
  useEffect(() => opened(), [])
  useEffect(() => {
    if (isReady) shows()
  }, [isReady])
  const asks = useAsks(
    [
      ...(answer?.again ? [{ says: 'Try again', does: answer.again }] : []),
      ...(back && !isBusy ? [{ says: OTHERS, does: back }] : []),
      ...(isBusy ? [] : attached.asks),
      ...offered.asks,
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
      if (entered?.heard(said) === '') return ''
      const other = letterCalled(said, others, true),
        leaves = leavesLetter(said)
      if (other !== undefined) pick(other)
      else if (leaves === 'back' && back) back()
      else if (leaves) done()
      else return undefined
      return ''
    },
    ...(!isBusy && { answers: (its, begin) => answers.answer(thread, its, begin) }),
  })
  useHint(isBusy ? undefined : SIGN_IT)
  return (
    <div className="reply hangs" data-goes={isBusy ? '' : undefined}>
      {signs && <SignsItself isPressed id={lastOf(thread).id} words={openIn(thread)} />}
      <Letter
        thread={thread}
        small={thread.about}
        answer={answer}
        isBusy={isBusy}
        stop={stop}
        row={attached.row}
        offered={offered.row}
      >
        <div className="inbox-foot">
          <p>{SIGN_IT}</p>
          {back && (
            <button type="button" className="dark" onClick={back}>
              {OTHERS}
            </button>
          )}
        </div>
      </Letter>
    </div>
  )
}

/** Who wrote, what, and their answer to it. `children`: what can be done as long as there's none. */
export function Letter({
  thread,
  small,
  answer,
  isBusy,
  stop,
  isOff,
  row,
  offered,
  children,
}: {
  thread: Thread
  small: string | undefined
  answer: Answer | undefined
  isBusy: boolean
  /** It won't be at that time, or not at all. */ isOff?: boolean | undefined
  /** What came with it. */ row?: ReactNode
  /** What they could answer. */ offered?: ReactNode
  stop: () => void
  children: ReactNode
}) {
  const onPaper = use(AnswerOnPaper),
    words = openIn(thread),
    name = whoIn(thread),
    doing = answer?.its?.steps.findLast(({ stands, looks }) => stands === 'doing' && !looks)
  return (
    <article className="letter approval inbox" data-reads-ms={toRead(words)}>
      <div className="who">
        <PersonMark name={name} logo={thread.app} />
        <span>
          <b dir="auto">{name}</b>
          <small dir="auto">{[small, alsoReads(thread)].filter(Boolean).join(' · ')}</small>
        </span>
      </div>
      <p className="theirs" dir="auto">
        {words}
      </p>
      {row}
      {!isOff && <DayBeside thread={thread} said={answer?.words} />}
      {!isOff && offered}
      <SignIt byRequest words={words} />
      {answer?.words && <YourWords words={answer.words} isRead={isBusy} />}
      {isBusy && onPaper && (
        <AtIt app={doing?.logo ?? thread.app} says={doing?.says ?? `Your answer to ${name}`} stop={stop} />
      )}
      {answer?.why && <Line isBeside says={answer.why} again={answer.again} />}
      {!isBusy && (!answer?.why || thread.invites) && children}
    </article>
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
