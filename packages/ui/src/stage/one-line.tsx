// The talk while nobody says anything, over your other apps: one line at the camera. It comes down by itself when somebody does, or when you press it.
import { useAudience } from '../look/audience.ts'
import { Shown } from '../moments/lid.tsx'
import { Movement, RoomLine } from '../parts/moving-line.tsx'
import type { OnStage } from './on-stage.ts'

export function OneLine({ on, opens }: { on: OnStage; opens: () => void }) {
  const { sharing } = useAudience(),
    { talk, turn, hands, isOnlyHeard, label, names } = on,
    picture = sharing ? undefined : turn?.picture
  return (
    <button type="button" className="stage-one-line" onClick={opens}>
      {picture && <Shown picture={picture} />}
      <b>{names.length ? label : isOnlyHeard ? 'Listening' : 'In person'}</b>
      {hands?.now.turn.begun ? <Movement turn={hands} /> : <RoomLine talk={talk} className="" />}
    </button>
  )
}
