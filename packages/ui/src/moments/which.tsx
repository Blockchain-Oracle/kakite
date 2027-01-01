// "Which Dad?" "Where do you write to him?" One question with a few things to pick from, each with its face or its icon. Nothing is chosen until you press one, or sign it.
import { FIRST_APPS } from '@kakite/core/apps/app'
import { askedNow, type Job } from '@kakite/core/kept/job'
import { knownAs, namedIn, type Shown } from '@kakite/core/sentence/known-as'
import { lastTime } from '@kakite/core/when'
import { Trash2 } from 'lucide-react'
import { use } from 'react'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useHint } from '../frame/shape-context.ts'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Tiles, type Tile } from '../parts/pick.tsx'
import { useKind, useThings } from '../use/things.ts'

export const tileOf = ({ says, is, logo, last }: Shown, i: number): Tile => ({
  id: says,
  name: says,
  picture: is === 'person' ? <PersonMark name={says} logo={logo} /> : <AppMark app={logo} name={says} />,
  ...(last && { when: lastTime(last) }),
  // The one they used last comes first. Without any of them it's only an order.
  isLikely: i === 0 && Boolean(last),
})

/** What its question offers, with their faces and icons. Nothing, when it isn't a question to pick in. */
export function useTiles({ question }: Pick<Job, 'question'>): Shown[] | undefined {
  const { things: people } = useKind('person'),
    { apps } = useThings()
  return question && !question.may
    ? knownAs(question.choices, { about: question.says, people, apps: [...apps, ...FIRST_APPS] })
    : undefined
}

/** Where it knows nobody of that name, the name they have there is an answer too. */
const OR_THE_NAME = 'Or sign the name they have there'

export function Which({
  job,
  of,
  busy,
  pick,
  drop,
}: {
  job: Job
  of: readonly Shown[]
  busy: boolean
  pick: (says: string) => void
  drop: () => void
}) {
  const isWhere = of.every(({ is }) => is === 'app'),
    isNew = isWhere && !of.some(({ last }) => last),
    onPaper = use(AnswerOnPaper),
    { things: people } = useKind('person'),
    whose = onPaper && isWhere ? namedIn(job.question?.says ?? '', people) : undefined
  // On paper that's what stands in the box under it.
  useHint(onPaper && isNew ? OR_THE_NAME : undefined)
  return (
    <section className="which-one" aria-busy={busy} data-new={isNew || undefined}>
      <h2 dir="auto">
        {whose && <PersonMark name={whose.words} />}
        {job.question?.says}
      </h2>
      <p className="asked-for" dir="auto">
        {askedNow(job)}
      </p>
      <Tiles of={of.map(tileOf)} pick={(says) => !busy && pick(says)} />
      <div className="ends">
        {isNew ? <span className="or-sign">{OR_THE_NAME}</span> : <small>{isWhere && 'I ask this only once.'}</small>}
        <Button look="round" aria-label="Throw it away" title="Throw it away" disabled={busy} onClick={drop}>
          <Trash2 size={21} aria-hidden />
        </Button>
      </div>
    </section>
  )
}
