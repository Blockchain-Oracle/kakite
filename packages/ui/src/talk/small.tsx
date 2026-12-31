// The talk goes on while you look at something else. It comes down small from the top: whoever signs it, and the words beside them.
// When they've finished it goes, and it comes back with the next thing they say.
import { addressOf } from '@kakite/core/places'
import type { Talk } from '@kakite/core/talk/talk'
import { lesson } from '../use/phrases.ts'
import { useHands } from '../use/hands.ts'
import { isBegun } from '../engine/room.ts'
import { useIsOver, useNow, useTalk, useTalks } from '../use/room.ts'
import { useSigner } from '../frame/in-the-way.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { useStays } from '../parts/stays.ts'
import { besideOf, isTalkBusy } from './beside.ts'
import { Note } from './note.tsx'
import { Said } from './said.tsx'
import { Stand } from './stand.tsx'
import { useTrouble } from './trouble.ts'
import { useYours, Yours } from './yours.tsx'

const STAYS_MS = 9_000,
  SIZE = { alone: 28, several: 22, least: 16 }

export function SmallTalk() {
  const { talk } = useTalk(),
    { place, inside } = useWhere(),
    isOver = useIsOver(talk)
  if (!talk || isOver || (place === 'in-person' && !inside.length)) return null
  return <Small talk={talk} />
}

function Small({ talk }: { talk: Talk }) {
  const now = useNow(talk),
    { how } = useTalks(),
    { go } = useWhere(),
    { hands } = useHands() ?? {},
    signs = useSigner(now.signer),
    opens = () => go(addressOf('in-person')),
    trouble = useTrouble(talk, now, { type: opens, pick: opens }),
    yours = useYours({ talk, now, hands }),
    beside = besideOf(now.lines, signs && signs.phase !== 'done' ? signs.at : undefined).slice(-2),
    isDown = useStays(isTalkBusy(now, signs?.phase) || Boolean(trouble), STAYS_MS) || yours.isDown
  if (!isBegun(now)) return null
  return (
    <aside className="talk-small" data-down={isDown ? '' : undefined} aria-label="Your talk" inert={!isDown}>
      <div className="talk-small-signer">
        <Stand signer={now.signer} isCovered={yours.isDown} />
      </div>
      <Said now={now} beside={beside} showsHow={how} size={SIZE}>
        {trouble && <Note talk={talk} it={trouble} />}
      </Said>
      <div className="talk-small-end">
        <button type="button" onClick={opens}>
          Open Talk
        </button>
        <button
          type="button"
          onClick={() => {
            lesson.set(undefined)
            talk.end()
            opens()
          }}
        >
          End
        </button>
      </div>
      <Yours its={yours} />
    </aside>
  )
}
