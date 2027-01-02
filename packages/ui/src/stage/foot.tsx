// What you can press in a talk. Over your other apps there are a few in the black itself. On the talk's page all of them stand under it, each with its name.
import { SAY } from '@kakite/core/talk/steer'
import {
  Hand,
  History,
  Keyboard,
  Maximize2,
  MessageCircleQuestion,
  Mic,
  Phone,
  Repeat,
  Square,
  Turtle,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { lesson } from '../use/phrases.ts'
import { useEngine } from '../use/provider.tsx'
import { Face } from '../parts/face.tsx'
import type { Engine } from '../engine/engine.ts'
import type { OnStage } from './on-stage.ts'
import { toSign } from './to-sign.ts'

/** It's over. What's asked about the words comes after. */
export function ends(engine: Engine) {
  lesson.set(undefined)
  engine.stage.theySign(false)
  engine.room.here.now().talk?.end()
}

/* ---------- over your other apps ---------- */

/** Who's there, and what you need while you look at something else. `larger`: to the talk's page. */
export function SmallFoot({ on, larger }: { on: OnStage; larger: () => void }) {
  const engine = useEngine(),
    { hands, isOnlyHeard, now, seats } = on,
    last = now.lines.findLast((one) => one.by === 'them'),
    talking = last && (last.isDraft || now.turn === 'signing') ? last.voice : undefined
  return (
    <div className="stage-foot">
      {seats.some(({ name }) => name) && (
        <span className="stage-there" aria-hidden>
          {seats.map(
            ({ name, id }) =>
              name && (
                <span key={name} data-on={id !== undefined && id === talking ? '' : undefined}>
                  <Face name={name} />
                </span>
              ),
          )}
        </span>
      )}
      <Pill Icon={MessageCircleQuestion} says="Ask Kakite" does={engine.whoGets.key} />
      {!hands && <Pill Icon={Hand} says="Answer" is="answer" does={() => toSign(engine, engine.room.answers)} />}
      <Pill Icon={Maximize2} says="Larger" does={larger} />
      {isOnlyHeard ? (
        <Pill Icon={Square} says="Stop" is="stop" does={() => ends(engine)} />
      ) : (
        <Pill Icon={Phone} says="End" is="end" does={() => ends(engine)} />
      )}
    </div>
  )
}
const Pill = ({ Icon, says, is, does }: { Icon: LucideIcon; says: string; is?: string; does: () => void }) => (
  <button type="button" data-is={is} onClick={does}>
    <Icon size={19} aria-hidden />
    {says}
  </button>
)

/* ---------- on its page ---------- */

export const Round = ({
  Icon,
  says,
  is,
  isOpen,
  does,
}: {
  Icon: LucideIcon
  says: string
  is?: 'end' | 'stop'
  /** What it opened is there. */ isOpen?: boolean
  does: () => void
}) => (
  <button type="button" className="talk-round" data-is={is} aria-pressed={isOpen} onClick={does}>
    <i>
      <Icon size={23} aria-hidden />
    </i>
    {says}
  </button>
)

export function PageFoot({ on }: { on: OnStage }) {
  const engine = useEngine(),
    { talk, now, hands, seats, stands, stopped, isOnlyHeard, isNaming, gets } = on,
    isTyping = stands.is === 'types' && stands.to !== 'kakite',
    // Whoever can't be heard can't say it again either.
    isHeard = !now.deaf,
    type = (
      <Round
        Icon={Keyboard}
        says={isNaming ? 'Type a name' : 'Type'}
        isOpen={isTyping}
        does={() => engine.stage.types()}
      />
    ),
    missed = (isHeard || now.lines.some((one) => one.by === 'them')) && (
      <Round
        Icon={History}
        says="What did I miss?"
        isOpen={Boolean(now.missed)}
        does={() => (now.missed ? talk.knowsIt() : talk.missed())}
      />
    ),
    answer = !hands && <Round Icon={Hand} says="Answer" does={() => toSign(engine, engine.room.answers)} />
  if (isNaming)
    return (
      <footer className="talk-rounds">
        {type}
        <button type="button" className="btn" onClick={() => engine.table.thatsEverybody(talk)}>
          That’s everybody
        </button>
      </footer>
    )
  if (isOnlyHeard && !hands)
    return (
      <footer className="talk-rounds">
        {answer}
        {missed}
        <Round Icon={Square} says="Stop" is="stop" does={() => ends(engine)} />
      </footer>
    )
  return (
    <footer className="talk-rounds">
      <div>
        {answer}
        {type}
        {isHeard && <Round Icon={Repeat} says="Again?" does={() => talk.say(SAY.again)} />}
        {isHeard && <Round Icon={Turtle} says="Slower?" does={() => talk.say(SAY.slower)} />}
        {isHeard && seats.length > 1 && <Round Icon={Hand} says="My turn" does={talk.myTurn} />}
        <Round Icon={MessageCircleQuestion} says="Ask Kakite" isOpen={gets.to === 'kakite'} does={engine.whoGets.key} />
        {missed}
      </div>
      <div>
        {hands && <Round Icon={Video} says="Stop camera" does={() => engine.hands.turn(false)} />}
        {stopped ? (
          <Round Icon={Mic} says="Listen again" does={engine.room.listensAgain} />
        ) : (
          isHeard && <Round Icon={Mic} says="Stop listening" does={() => engine.room.stopsListening()} />
        )}
        <Round Icon={Phone} says="End" is="end" does={() => ends(engine)} />
      </div>
    </footer>
  )
}
