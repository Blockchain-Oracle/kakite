// Over the Mac's own list, where Kakite is allowed to write or to see. It goes on by itself when Kakite is switched on there.
import { Hand } from 'lucide-react'
import type { Asks } from '../../contract.ts'
import { mac } from '../bridge.ts'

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
