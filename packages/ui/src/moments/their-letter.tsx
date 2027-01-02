// What somebody wrote to them, open. What they sign next is their answer: it stands under it with the line running, until it has become the card that waits for their yes.
import { saidToJob } from '@kakite/core/kept/job'
import { leavesLetter, letterCalled } from '@kakite/core/inbox/which-letter'
import type { Thread } from '@kakite/core/inbox/thread'
import { openIn } from '@kakite/core/inbox/says'
import { lastOf, whoIn } from '@kakite/core/inbox/who-wrote'
import { lastTime } from '@kakite/core/when'
import { use, useEffect, useEffectEvent, type ReactNode } from 'react'
import { useHint, useInFront } from '../frame/shape-context.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { useEntered } from '../use/entered.ts'
import { toRead } from '../use/passes.ts'
import { useThings } from '../use/things.ts'
import { useAnswers, type Answer } from './answers.ts'
import { useAttachedTo } from './attached-to.tsx'
import { DayBeside } from './day-beside.tsx'
import { Line } from './line.tsx'
import { useOffered } from './offered.tsx'
import { SignIt, SignItAgain, SignsItself } from './sign-it.tsx'
import { useAsks } from './signed-answers.ts'
import { YourWords } from './words.tsx'

export const SIGN_IT = 'Sign your answer'
const /** Nobody reads an answer to it. So what they say is for Kakite. */ ABOUT_IT = 'Ask me about it',
  ABOUT_ON_PAPER = 'Sign or type about it',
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
  /** They asked for it to be signed. Another one each time they ask, so it's signed once for each. */ signs?:
    | string
    | undefined
  /** Only this of it is signed. */ part?: string
  /** They asked for it by name, in these words. */ asked?: string
}

export function TheirLetter(its: Its) {
  const attached = useAttachedTo(its.thread, its.begun)
  if (attached.opened) return attached.opened
  // Somebody signed it to them the first time it stood here.
  return <Opened {...its} signs={its.signs && (attached.wasOpen ? '' : its.signs)} attached={attached} />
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
  part,
  asked,
  attached,
}: Its & { attached: Attached }) {
  const { isNotice } = thread,
    toSign = part ?? openIn(thread),
    onPaper = use(AnswerOnPaper),
    asksFor = isNotice ? (onPaper ? ABOUT_ON_PAPER : ABOUT_IT) : SIGN_IT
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
    ...(isNotice
      ? { reads: { name: asked ?? whoIn(thread), isLetter: true, words: () => openIn(thread) } }
      : !isBusy && { answers: (its, begin) => answers.answer(thread, its, begin) }),
  })
  useHint(isBusy ? undefined : asksFor)
  return (
    <div className="reply hangs" data-goes={isBusy ? '' : undefined}>
      {signs && <SignsItself isPressed id={`${signs} ${lastOf(thread).id}`} words={toSign} />}
      <Letter
        thread={thread}
        toSign={toSign}
        small={thread.about}
        answer={answer}
        isBusy={isBusy}
        stop={stop}
        row={attached.row}
        offered={offered.row}
      >
        <div className="inbox-foot">
          <p>{asksFor}</p>
          {(signs !== undefined || asked) && <SignItAgain words={toSign} />}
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
  toSign,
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
  /** What of it is signed, when it isn't all of it. */ toSign?: string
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
    <article
      className="letter approval inbox"
      data-notice={thread.isNotice && onPaper ? '' : undefined}
      data-reads-ms={toRead(words)}
    >
      {thread.isNotice && onPaper ? (
        <FromOffice thread={thread} name={name} />
      ) : (
        <div className="who">
          <PersonMark name={name} logo={thread.app} />
          <span>
            <b dir="auto">{name}</b>
            <small dir="auto">{[small, alsoReads(thread)].filter(Boolean).join(' · ')}</small>
          </span>
        </div>
      )}
      <p className="theirs" dir="auto">
        {words}
      </p>
      {row}
      {!isOff && <DayBeside thread={thread} said={answer?.words} />}
      {!isOff && offered}
      <SignIt byRequest words={toSign ?? words} />
      {answer?.words && <YourWords words={answer.words} isRead={isBusy} />}
      {isBusy && onPaper && (
        <AtIt app={doing?.logo ?? thread.app} says={doing?.says ?? `Your answer to ${name}`} stop={stop} />
      )}
      {answer?.why && <Line isBeside says={answer.why} again={answer.again} />}
      {!isBusy && (!answer?.why || thread.invites) && children}
    </article>
  )
}

/** Nobody in person wrote it. So it lies there like a letter that came in the post: from where, and when. */
function FromOffice({ thread, name }: { thread: Thread; name: string }) {
  const { apps } = useThings(),
    app = apps.find(({ id }) => id === thread.at)?.name ?? ''
  return (
    <header className="from-office">
      <span dir="auto">{name}</span>
      <span>
        {app && <AppMark small app={thread.app} name={app} />}
        {app && `${app} · `}
        {lastTime(lastOf(thread).at)}
      </span>
    </header>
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
