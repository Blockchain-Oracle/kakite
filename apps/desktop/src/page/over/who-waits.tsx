// Who waits for your yes. With nothing hanging from the shape they're small faces at its right. With a card hanging there, the others lie behind it, and spread when you go over them.
import { didOf, isWorking, newestOf, type Step } from '@kakite/core/kept/job'
import type { MyCard } from '@kakite/core/kept/kept'
import { calledOn, names, titleOf } from '@kakite/core/cards/says'
import { useWaits } from '@kakite/ui/frame/needs-you'
import { Line, UNDO_MS, undoes } from '@kakite/ui/moments/line'
import { CardMark } from '@kakite/ui/moments/card-head'
import { AppMark } from '@kakite/ui/parts/app-mark'
import { Face } from '@kakite/ui/parts/face'
import { useEntered } from '@kakite/ui/use/entered'
import { useToJobs } from '@kakite/ui/use/jobs'
import { usePasses } from '@kakite/ui/use/passes'
import { useThings } from '@kakite/ui/use/things'
import { useState, type CSSProperties } from 'react'

/** More than that, and it's a list. That's on Home. */
const MOST = 4,
  /** So many of them are seen behind a card. For the rest there's a number. */ MOST_BEHIND = 2,
  UNDONE = 'Undone.',
  UNDONE_MS = 1_600

/** `not`: those hang there already. */
function useOthers(not: (string | undefined)[]) {
  return useWaits()
    .items.filter((one) => one.kind === 'cards')
    .filter(({ cards, group }) => !not.includes(group) && !cards.some(({ id }) => not.includes(id)))
}
const whose = (card: MyCard) => names(card) || titleOf(card)

export function WhoWaits({ not, open }: { not: (string | undefined)[]; open: (path: string) => void }) {
  const others = useOthers(not)
  if (!others.length) return null
  return (
    <div className="who-waits">
      {others.slice(0, MOST).map(({ id, card, cards }) => (
        <button
          key={id}
          type="button"
          title={whose(card)}
          aria-label={`${whose(card)} waits for your yes`}
          onClick={() => open(`/home/${id}`)}
        >
          {cards.length > 1 ? (
            <span className="face">{cards.length}</span>
          ) : card.to[0] ? (
            <Face name={calledOn(card.to[0])} />
          ) : (
            <AppMark small app={card.logo} name={card.app ?? ''} />
          )}
        </button>
      ))}
    </div>
  )
}

/** What stands in the card itself: an entry in their calendar. Several cards at once show none of it. */
function useInCard(card: string) {
  const { cards } = useThings(),
    group = cards.find(({ id }) => id === card)?.group,
    isAlone = cards.filter((one) => one.group === group).length === 1
  return useEntered(group && isAlone ? { job: group } : undefined)?.step.id
}
/** What the same sentence did already, without needing a yes. Without `undo` it can't be taken back, or not right now. */
type DidToo = { step: Step; undo: (() => Promise<unknown>) | undefined }
export function useDidToo(card: string | undefined): DidToo[] {
  const { cards, jobOf } = useThings(),
    group = cards.find(({ id }) => id === card)?.group,
    job = group ? jobOf(group) : undefined,
    toJobs = useToJobs()
  if (!job) return []
  return didOf({ steps: newestOf(job) })
    .filter((step) => !step.card && step.stands !== 'waits')
    .map((step) => ({
      step,
      undo:
        !isWorking(job) && step.canUndo && step.stands === 'done'
          ? () => toJobs({ do: 'undo', id: job.id, step: step.id })
          : undefined,
    }))
}
/** It's on its way from the press until the app has answered. If it's still done then, it didn't work, and the arrow stands there again. */
function useTakesBack({ step, undo }: DidToo) {
  const [asked, setAsked] = useState<'asks' | 'asked'>()
  return {
    isUndone: step.stands === 'undone',
    isBusy: step.stands === 'done' && (asked === 'asks' || (asked === 'asked' && !undo)),
    takeBack:
      undo &&
      (() => {
        setAsked('asks')
        void undo()
          .catch(() => {})
          .then(() => setAsked('asked'))
      }),
  }
}
const TakingBack = () => <span className="spinner" aria-label="Taking it back" />

/** The card has gone. What the same sentence did besides comes up once more, for as long as anything can be taken back. */
export function DidBesides({ card, done }: { card: string; done: () => void }) {
  const [its] = useDidToo(card)
  return its ? <Besides {...its} done={done} /> : null
}
function Besides({ done, ...its }: DidToo & { done: () => void }) {
  const { step } = its,
    { isUndone, isBusy, takeBack } = useTakesBack(its)
  return (
    <Line
      says={isUndone ? UNDONE : step.says}
      done={<AppMark app={step.logo} name={step.app ?? step.says} />}
      acts={takeBack && !isBusy ? [undoes(takeBack)] : []}
      lasts={isUndone ? UNDONE_MS : UNDO_MS}
      gone={isBusy ? undefined : done}
    >
      {isBusy && <TakingBack />}
    </Line>
  )
}

export function LiesBehind({ card, open }: { card: string; open: (path: string) => void }) {
  const others = useOthers([card]),
    inCard = useInCard(card),
    didToo = useDidToo(card).filter(({ step }) => step.id !== inCard),
    [isAll, setIsAll] = useState(false)
  const all = [
    ...didToo.map((its) => <Did key={its.step.id} {...its} />),
    ...others.toReversed().map(({ id, card: its }) => (
      <button key={id} type="button" className="behind-one" onClick={() => open(`/home/${id}`)}>
        <CardMark card={its} />
        <span>
          <b>{whose(its)}</b>
          <small dir="auto">{its.words}</small>
        </span>
      </button>
    )),
  ]
  if (!all.length) return null
  const shown = isAll ? all : all.slice(0, MOST_BEHIND),
    more = all.length - shown.length
  return (
    <div className="lies-behind">
      {shown.map((one, i) => (
        <div key={one.key} style={{ '--at': i + 1 } as CSSProperties}>
          {one}
        </div>
      ))}
      <button
        type="button"
        className="behind-more"
        data-none={more ? undefined : ''}
        style={{ '--at': shown.length + 1 } as CSSProperties}
        onClick={() => setIsAll(true)}
      >
        <span>{all.length} more</span>
        <span>{more} more</span>
      </button>
    </div>
  )
}
function Did(its: DidToo) {
  const { step } = its,
    { isUndone, isBusy, takeBack } = useTakesBack(its),
    [isOver, setIsOver] = useState(isUndone)
  usePasses(isUndone ? UNDONE_MS : undefined, () => setIsOver(true))
  if (isOver) return null
  const { says, shows } = undoes(() => {})
  return (
    <div className="behind-one">
      <AppMark app={step.logo} name={step.app ?? step.says} />
      <span>
        <b dir="auto">{isUndone ? UNDONE : step.says}</b>
      </span>
      {isBusy ? (
        <TakingBack />
      ) : (
        takeBack && (
          <button type="button" title={says} aria-label={`${says} “${step.says}”`} onClick={takeBack}>
            {shows}
          </button>
        )
      )}
    </div>
  )
}
