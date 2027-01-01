// "Which Dad?" "Where do you write to him?" One question with a few things to pick from, each with its face or its icon. Nothing is chosen until you press one, or sign it.
import { FIRST_APPS, TO_PEOPLE, usable } from '@kakite/core/apps/app'
import { askedNow, type Job } from '@kakite/core/kept/job'
import { knownAs, namedIn, nobodyCalled, type Shown } from '@kakite/core/sentence/known-as'
import { lastTime } from '@kakite/core/when'
import { Trash2 } from 'lucide-react'
import { use } from 'react'
import { device } from '../engine/device.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useHint } from '../frame/shape-context.ts'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { apart } from '../parts/face.tsx'
import { Tiles, type Tile } from '../parts/pick.tsx'
import { useKind, useThings } from '../use/things.ts'

/** `isOut`: nobody signed in there yet, while another one of them is. */
export const tilesOf = (of: readonly Shown[], isOut?: (one: Shown) => boolean): Tile[] => {
  // Two Dads beside each other have to look like two.
  const colours = apart(of.map(({ says }) => says))
  return of.map((one, i) => {
    const { says, is, logo, last } = one,
      when = last ? lastTime(last) : isOut?.(one) && NOT_YET
    return {
      id: says,
      name: says,
      picture: is === 'person' ? <PersonMark name={says} colour={colours[i]} /> : <AppMark app={logo} name={says} />,
      ...(when && { when }),
      // The one they used last comes first. Without any of them it's only an order.
      isLikely: i === 0 && Boolean(last),
    }
  })
}
const NOT_YET = 'Not connected yet'

/** What its question offers, with their faces and icons. Nothing, when it isn't a question to pick in. */
export function useTiles({ question }: Pick<Job, 'question'>): Shown[] | undefined {
  const { things: people } = useKind('person'),
    { apps } = useThings()
  return question && !question.may
    ? knownAs(question.choices, { about: question.says, people, apps: [...apps, ...FIRST_APPS] })
    : undefined
}

/** In a browser, with none of their apps connected yet: whichever they pick, its own page to sign in comes next, so that's said before. */
const SIGN_IN_FIRST = 'Nothing’s connected yet, so you sign in there first.'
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
  const { apps } = useThings(),
    isWhere = of.every(({ is }) => is === 'app'),
    isFirst = isWhere && !device().presses && !apps.some((one) => TO_PEOPLE.includes(one.app) && usable(one)),
    // Somebody is looked for by the name they have there, so there has to be a place to look in.
    isNew = isWhere && !isFirst && !of.some(({ last }) => last),
    onPaper = use(AnswerOnPaper),
    { things: people } = useKind('person'),
    { says: asks = '', for: message } = job.question ?? {},
    known = isWhere ? namedIn(asks, people) : undefined,
    whose = known?.words ?? (isWhere ? message?.to : undefined),
    isOut = ({ logo }: Shown) =>
      isWhere && !isFirst && !device().presses && !apps.some((one) => one.app === logo && usable(one)),
    why = isFirst ? SIGN_IN_FIRST : isNew && !known && whose && nobodyCalled(whose, job.steps)
  // On paper that's what stands in the box under it.
  useHint(onPaper && isNew ? OR_THE_NAME : undefined)
  return (
    <section className="which-one" aria-busy={busy} data-new={isNew || undefined}>
      <header>
        {whose && <PersonMark name={whose} />}
        <h2 dir="auto">{asks}</h2>
        {why && <p>{why}</p>}
      </header>
      <p className="asked-for" dir="auto">
        {message?.words ?? askedNow(job)}
      </p>
      <Tiles of={tilesOf(of, isOut)} pick={(says) => !busy && pick(says)} />
      <div className="ends">
        {isNew ? <span className="or-sign">{OR_THE_NAME}</span> : <small>{isWhere && 'I ask this only once.'}</small>}
        <Button look="round" aria-label="Throw it away" title="Throw it away" disabled={busy} onClick={drop}>
          <Trash2 size={21} aria-hidden />
        </Button>
      </div>
    </section>
  )
}
