// What Kakite does for them every morning, when they weren't there for it: "You missed one this morning." One card for all of it, told once. And when it didn't come twice, what it's waiting for.
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { gistOf, saysMissed, whyItStopped, type Came as One } from '@kakite/core/kept/missed'
import { saysEvery } from '@kakite/core/kept/every'
import { savedSources } from '@kakite/core/kept/outcome'
import { pausedOrOn, routineOf } from '@kakite/core/kept/routine'
import { asWritten } from '@kakite/core/kept/thing'
import { timeOf } from '@kakite/core/when'
import { Trash2 } from 'lucide-react'
import { use, useEffect, useState, type ReactNode } from 'react'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useShape } from '../frame/shape-context.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Thing } from '../parts/thing.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useCameAgain, type Came } from '../use/again.ts'
import { useKeepsDue, type Timed } from '../use/due.ts'
import { useNote } from '../use/note.ts'
import { usePasses } from '../use/passes.ts'
import { DuePicture, nameOf } from './due.tsx'
import { JobIn } from './job.tsx'
import { toConnect } from './not-connected.tsx'
import { useSignedAnswers } from './signed-answers.ts'

/** Afterwards it lies in Library, and nobody is told a second time. */
const TOLD_MS = 20_000

/** It has no place of its own: it comes where Kakite answers, once nothing else stands there. */
export function CameAgain({ isBusy, close }: { isBusy: boolean; close: () => void }) {
  const { say } = useShape()
  useCameAgain(isBusy, (news) => say(<Told news={news} close={close} />))
  return null
}

function Told({ news, close }: { news: Came; close: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  if (news.is === 'failed') return <Failed {...news} close={close} />
  const one = news.is === 'came' ? news : news.all.length + news.reminders.length === 1 ? news.all[0] : undefined
  if (one && (isOpen || news.is === 'came')) return <JobIn id={one.job.id} done={close} />
  return news.is === 'missed' ? <Missed {...news} isOpen={isOpen} open={() => setIsOpen(true)} close={close} /> : null
}

function Missed({
  all,
  reminders,
  isOpen,
  open,
  close,
}: {
  all: One<Mine>[]
  reminders: Mine[]
  isOpen: boolean
  open: () => void
  close: () => void
}) {
  const many = all.length + reminders.length,
    { at } = all[0]!,
    day = new Date(at).toLocaleDateString(undefined, { weekday: 'long' })
  const small = (came: One<Mine>) =>
    many === 1 ? saysEvery(routineOf(came.one).every) : timeOf(new Date(came.at).toISOString())
  return (
    <Card
      key={isOpen ? 'open' : 'told'}
      title={isOpen ? day : saysMissed(many, at)}
      isMany={many > 1}
      job={all[0]!.job.id}
      close={close}
      answers={isOpen ? [] : [{ says: 'Show me', does: open, isMain: true }]}
      bin={isOpen ? undefined : 'Not today'}
    >
      {all.map((came) => (
        <Thing
          key={came.one.id}
          picture={<Picture {...came} />}
          {...(isOpen ? gistOf(came) : { says: came.name, small: small(came) })}
        />
      ))}
      {(reminders as Timed[]).map((one) => (
        <Thing
          key={one.id}
          picture={<DuePicture one={one} />}
          says={nameOf(one as Parameters<typeof nameOf>[0])}
          small={isOpen ? 'You asked me to remind you' : timeOf(one.body.at as string)}
        />
      ))}
    </Card>
  )
}

/** It was tried twice, and nobody is asked a third time. Nothing is lost: it lies in Library, and goes on from there. */
function Failed({ one, name, job, close }: One<Mine> & { close: () => void }) {
  const { go } = useWhere(),
    keep = useKeepsDue(),
    tell = useNote(),
    { needs } = job
  return (
    <Card
      title={`“${asWritten(name)}” didn’t come twice.`}
      small={whyItStopped(job)}
      job={job.id}
      close={close}
      answers={[
        needs
          ? {
              says: 'Sign in',
              isMain: true,
              does: () => {
                close()
                go(`/${toConnect(needs).join('/')}`)
              },
            }
          : {
              says: 'Go on',
              isMain: true,
              does: () => {
                const change = pausedOrOn(asChange(one))
                close()
                keep(change)
                tell({ words: `It goes on. ${saysEvery(routineOf(change).every)}.` })
              },
            },
        { says: 'Later', does: close },
      ]}
    />
  )
}

/** The app it looked in. Without one, the hour it comes at. */
function Picture({ one, job }: One<Mine>) {
  const [its] = savedSources(job)
  return its ? <AppMark app={its.logo} name={its.app} /> : <DuePicture one={one as Timed} />
}

function Card({
  title,
  isMany,
  job,
  small,
  answers,
  bin,
  close,
  children,
}: {
  title: string
  isMany?: boolean
  /** What lies on the paper doesn't lie in the tray under it too. */ job: string
  small?: string
  answers: { says: string; does: () => void; isMain?: boolean }[]
  /** What throwing it away is called. */ bin?: string | undefined
  close: () => void
  children?: ReactNode
}) {
  const onPaper = use(AnswerOnPaper),
    { inView } = useShape()
  useEffect(() => (onPaper ? inView(job) : undefined), [onPaper, job, inView])
  usePasses(TOLD_MS, close)
  useSignedAnswers([...answers, ...(bin ? [{ says: bin, does: close }] : [])], false)
  return (
    <section className="came-again" data-many={isMany ? '' : undefined} role="status">
      <h2 dir="auto">{title}</h2>
      {small && <p dir="auto">{small}</p>}
      {children}
      {answers.length > 0 && (
        <div className="ends">
          {answers.map(({ says, does, isMain }) => (
            <Button key={says} look={isMain ? 'main' : 'plain'} onClick={does}>
              {says}
            </Button>
          ))}
          {bin && (
            <Button look="round" aria-label={bin} title={bin} onClick={close}>
              <Trash2 size={21} aria-hidden />
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
