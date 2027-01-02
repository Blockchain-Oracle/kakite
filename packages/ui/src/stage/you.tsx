// Your own picture, and at its foot who gets what you sign. In the corner of whoever signs to you, or large when nobody does.
import { useAudience } from '../look/audience.ts'
import { Shown } from '../moments/lid.tsx'
import type { OnStage } from './on-stage.ts'

const SIDES = ['left', 'right'] as const
export function You({ on, isCorner }: { on: OnStage; isCorner: boolean }) {
  const { sharing } = useAudience(),
    { turn, hands, label, whose, isBack } = on
  return (
    <div
      className="stage-you"
      data-corner={isCorner ? '' : undefined}
      data-up={turn?.begun ? '' : undefined}
      data-gets={whose}
      data-back={isBack ? '' : undefined}
    >
      {/* Whoever sees your screen sees you already, or shouldn't. */}
      {turn?.picture && !sharing && <Shown picture={turn.picture} />}
      {turn?.help === 'two' &&
        hands &&
        SIDES.map((side) => (
          <button
            key={side}
            type="button"
            className="stage-which"
            data-side={side}
            aria-label={`I’m on the ${side}`}
            onClick={() => hands.pick(side)}
          />
        ))}
      <span className="stage-gets" role="status">
        {label}
      </span>
    </div>
  )
}
