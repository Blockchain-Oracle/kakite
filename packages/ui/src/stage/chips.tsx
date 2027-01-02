// Under the words, and over the round buttons: what the others can do besides talking, and what's written down. All of it stands there in words.
import type { ReactNode } from 'react'
import { useEngine } from '../use/provider.tsx'
import type { OnStage } from './on-stage.ts'

export function Chips({ on }: { on: OnStage }) {
  const engine = useEngine(),
    { theySign, theyType, teaches } = engine.stage,
    { talk, now, stands, hands, seats, isOnlyHeard } = on,
    /** They talk to you, and not only to each other. */ isWithYou = !isOnlyHeard || Boolean(hands),
    isSigning = stands.is === 'their sign'
  return (
    <div className="talk-chips">
      {isWithYou && !isSigning && (
        <>
          {/* What they show is read by your camera. */}
          {hands && <Chip does={() => theySign()}>Let them sign</Chip>}
          <Chip isOn={stands.is === 'they type'} does={() => theyType()}>
            Let them type
          </Chip>
          {hands && (
            <Chip isOn={stands.is === 'they learn'} does={() => teaches(stands.is === 'they learn' ? undefined : '')}>
              Show them a sign
            </Chip>
          )}
        </>
      )}
      {/* Nobody can be asked who can't be heard. */}
      {isWithYou && !now.deaf && !seats.some(({ name }) => name) && (
        <Chip does={() => engine.table.asksForNames(talk)}>Ask for their names</Chip>
      )}
      <Chip isOn={Boolean(now.isForgetting)} does={() => talk.forget(!now.isForgetting)}>
        {now.isForgetting ? 'Write it down again' : 'Write nothing down'}
      </Chip>
    </div>
  )
}
const Chip = ({ isOn, does, children }: { isOn?: boolean; does: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={isOn} onClick={does}>
    {children}
  </button>
)
