// Under whoever is in front: who waits besides, which place didn't answer, and who just got their answer, with the arrow for as long as it can be taken back.
import { isGoing } from '@kakite/core/cards/card'
import { stateOf } from '@kakite/core/cards/says'
import { shortIn } from '@kakite/core/inbox/says'
import { jobLine } from '@kakite/core/kept/job-line'
import { keyOf, type Thread } from '@kakite/core/inbox/thread'
import { whoIn } from '@kakite/core/inbox/who-wrote'
import { RotateCw, Undo2 } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Place } from '../engine/looks.ts'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { apart } from '../parts/face.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useFacts } from '../use/now.ts'
import { usePasses } from '../use/passes.ts'
import { useSlots } from '../use/slots.ts'
import type { Answer } from './answers.ts'
import { UNDO_MS } from './line.tsx'
import { toConnect } from './not-connected.tsx'
import { useSlides } from './slides.ts'

/** So many of them are seen at once. For the rest there's a number. */
const MOST = 2

type Its = {
  /** Who waits besides the one in front. */ queue: readonly Thread[]
  of: (thread: Thread) => Answer | undefined
  leaving: readonly Thread[]
  finished: readonly Thread[]
  /** Its arrow has gone. */ over: (thread: Thread) => void
  places: readonly Place[]
  again: (at: string) => void
  isAll: boolean
  showAll: () => void
  bring: (thread: Thread) => void
  back: (thread: Thread) => void
}
export function Rows({ queue, of, leaving, finished, over, places, again, isAll, showAll, bring, back }: Its) {
  const { rows } = useSlots(),
    itsRef = useRef<HTMLDivElement>(null),
    all = [...queue, ...leaving, ...finished],
    colours = apart(all.map(whoIn)),
    shown = isAll ? queue : queue.slice(0, MOST),
    more = queue.length - shown.length,
    others = places.filter(({ is }) => is !== 'there' && is !== 'partly')
  useSlides(itsRef)
  const mark = (thread: Thread) => (
    <PersonMark name={whoIn(thread)} logo={thread.app} colour={colours[all.indexOf(thread)]} />
  )
  const its = (all.length > 0 || others.length > 0) && (
    <div className="waits-rows" ref={itsRef} data-all={isAll ? '' : undefined}>
      {shown.map((thread) => {
        const state = saysOf(of(thread))
        return (
          <div key={keyOf(thread)} data-key={keyOf(thread)} className="waits-row">
            <button type="button" onClick={() => bring(thread)}>
              {mark(thread)}
              <span>
                <b dir="auto">{whoIn(thread)}</b>
                <small dir="auto" data-state={state ? '' : undefined}>
                  {state ?? shortIn(thread)}
                </small>
              </span>
            </button>
          </div>
        )
      })}
      {more > 0 && (
        <button type="button" className="waits-more" onClick={showAll}>
          {more} more
        </button>
      )}
      {others.map((place) => (
        <ItsPlace key={place.at} place={place} again={again} />
      ))}
      {leaving.map((thread) => (
        <Leaves
          key={keyOf(thread)}
          thread={thread}
          says={of(thread)?.says === 'no' ? 'Saying no' : 'Sending'}
          mark={mark(thread)}
          back={back}
        />
      ))}
      {finished.map((thread) => (
        <Leaves key={keyOf(thread)} thread={thread} says="Done" mark={mark(thread)} back={back} over={over} />
      ))}
    </div>
  )
  return its && rows ? createPortal(its, rows) : its || null
}

/** How far their answer is. Without one, what was asked stands there. */
const saysOf = (answer: Answer | undefined) => {
  const [card] = answer?.cards ?? []
  if (!answer) return undefined
  if (answer.why) return answer.why
  if (answer.isBusy) return 'Writing'
  // Nothing went out, and it says why.
  if (answer.its && !card) return jobLine(answer.its)
  return card && !isGoing(card) && card.stands !== 'waiting' ? stateOf(card, Date.parse(card.stoodAt)) : 'Not sent yet'
}

function Leaves({
  thread,
  says,
  mark,
  back,
  over,
}: {
  thread: Thread
  says: string
  mark: ReactNode
  back: (thread: Thread) => void
  over?: (thread: Thread) => void
}) {
  const { hands } = useFacts()
  usePasses(over && UNDO_MS, () => over?.(thread))
  return (
    <div className="waits-row" data-key={keyOf(thread)} data-leaves={hands === 'up' ? 'held' : ''} role="status">
      {mark}
      <span>
        <b dir="auto">{whoIn(thread)}</b>
        <small data-state="">{says}</small>
      </span>
      <button
        type="button"
        className="waits-back"
        title="Undo"
        aria-label={`Undo ${whoIn(thread)}`}
        onClick={() => back(thread)}
      >
        <Undo2 size={21} strokeWidth={2.2} aria-hidden />
      </button>
    </div>
  )
}

/** One place that's still being looked through, or that nothing came from. */
function ItsPlace({ place: { at, app, name, label, is, why }, again }: { place: Place; again: (at: string) => void }) {
  const { go } = useWhere()
  return (
    <div className="waits-row" data-key={at} role="status">
      <AppMark app={app} name={name} />
      <span>
        <b>
          {is === 'looks'
            ? `Looking in ${label}`
            : is === 'out'
              ? `${label} wants you to sign in again.`
              : (why ?? `${label} didn’t answer`)}
        </b>
      </span>
      {is === 'out' ? (
        <button
          type="button"
          className="waits-sign-in"
          onClick={() => go(`/${toConnect({ app, id: at, name }).join('/')}`)}
        >
          Sign in
        </button>
      ) : (
        is === 'silent' && (
          <button
            type="button"
            className="waits-back"
            title="Try again"
            aria-label="Try again"
            onClick={() => again(at)}
          >
            <RotateCw size={20} strokeWidth={2.2} aria-hidden />
          </button>
        )
      )}
    </div>
  )
}
