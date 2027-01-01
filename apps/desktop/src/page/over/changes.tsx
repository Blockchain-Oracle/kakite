// What it changed in your own text, before it stands there.
import { whatChanged } from '@kakite/core/about/changed'
import { Hand } from 'lucide-react'
import { Fragment } from 'react'
import type { Asks } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { WAITS_MS } from '@kakite/ui/moments/line'
import { usePasses } from '@kakite/ui/use/passes'

const CROSSED = { same: 'span', gone: 's', new: 'ins' } as const
export function Changes({
  old,
  words,
  keep,
  undo,
  answer,
  before,
}: {
  old: string
  words: string
  keep: () => void
  undo: () => void
  /** It was about something they selected, so they may only have asked. */ answer: (() => void) | undefined
  /** It was changed more than once, so theirs isn't the crossed-out one. */ before?: (() => void) | undefined
}) {
  usePasses(WAITS_MS, keep)
  return (
    <div className="card" role="status">
      <p className="changes" dir="auto">
        {whatChanged(old, words).map(({ words: part, is }, i) => {
          const Part = CROSSED[is],
            end = part.trimEnd()
          return (
            <Fragment key={i}>
              <Part>{end}</Part>
              {part.slice(end.length)}
            </Fragment>
          )
        })}
      </p>
      <div className="gap">
        <button type="button" className="dark white" onClick={keep}>
          Keep it
        </button>
        {before && (
          <button type="button" className="dark" onClick={before}>
            The one before
          </button>
        )}
        <button type="button" className="dark" onClick={undo}>
          Put mine back
        </button>
        {answer && (
          <button type="button" className="dark" onClick={answer}>
            Answer instead
          </button>
        )}
      </div>
    </div>
  )
}

/** Over the Mac's own list. It goes on by itself when Kakite is switched on there. */
export function LetMe({ list, how, isToSee, away }: Asks & { isToSee: boolean; away: () => void }) {
  return (
    <div className="card help">
      <h2>
        {how === 'drag'
          ? 'Drag me into the list'
          : isToSee
            ? 'Let me see what’s in front of you'
            : 'Let me put your words in the box'}
      </h2>
      {how === 'drag' ? (
        <>
          <button
            type="button"
            className="me"
            draggable
            aria-label={`Kakite. Drag it into “${list}”`}
            onDragStart={(drag) => {
              drag.preventDefault()
              mac.drag()
            }}
          >
            <Hand size={34} strokeWidth={2} aria-hidden />
          </button>
          <p className="fine">Already there? Switch me on.</p>
        </>
      ) : (
        <ol>
          {['Press +', 'Pick Kakite', 'Choose At Any Time'].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <div className="gap">
        <button type="button" className="dark" onClick={away}>
          Later
        </button>
      </div>
    </div>
  )
}
