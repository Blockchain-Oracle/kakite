// A question that went to several people lies in the tray as one leaf, until everybody has answered: what was asked, and who has. Pressed, it says what they wrote so far.
import { answeredSays, headOf, nameOfRound } from '@kakite/core/inbox/round-says'
import { countOf, hasAnswered, namesIn } from '@kakite/core/inbox/round'
import { useShape } from '../../frame/shape-context.ts'
import { TheyAnswered } from '../../moments/they-answered.tsx'
import { Faces } from '../../parts/faces.tsx'
import type { MyRound } from '../../use/rounds.ts'

export function RoundLeaf({ round }: { round: MyRound }) {
  const { say } = useShape(),
    name = nameOfRound(round)
  return (
    <button
      type="button"
      className="tray-item round-leaf"
      data-stays=""
      aria-label={`${name}, ${answeredSays(round)}`}
      onClick={() => say(<TheyAnswered key={round.id} round={round} close={() => say(null)} />)}
    >
      <b dir="auto">{name}</b>
      <span className="tray-paper">
        <span className="round-head" dir="auto">
          {headOf(round)}
        </span>
        <Faces names={namesIn(round)} has={round.asked.map(hasAnswered)} />
        <span className="round-count">{countOf(round)}</span>
      </span>
    </button>
  )
}
