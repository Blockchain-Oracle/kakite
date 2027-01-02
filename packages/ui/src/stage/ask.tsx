// A question that's only for Kakite, in the middle of a talk (rule 78). The people hear nothing of it, and it says so the whole time.
import { ONLY_KAKITE, nextGoes, theirLabel } from '@kakite/core/talk/who-gets-it'
import { Check, MessageCircleQuestion, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Answer as Its } from '../engine/stage.ts'
import { useFits } from '../parts/fits.ts'
import { Keys } from '../parts/keys.tsx'
import { useKeysHere } from '../use/key-says.ts'
import { useEngine } from '../use/provider.tsx'
import { YOUR_LETTERS } from './letters.ts'
import { Before, YourWords } from './mine.tsx'
import type { OnStage } from './on-stage.ts'

const THEY_HEAR_NOTHING = 'They hear nothing'
/** What Kakite says itself stands in its own letters. */
export function Says({ children, more, acts }: { children: ReactNode; more?: ReactNode; acts?: ReactNode }) {
  return (
    <div className="stage-says">
      <h2>{children}</h2>
      {more && <p>{more}</p>}
      {acts && <div className="stage-acts">{acts}</div>}
    </div>
  )
}

/** It waits for your question. */
export function AsksYou({ on }: { on: OnStage }) {
  const engine = useEngine()
  return (
    <>
      <Before on={on} />
      <Says
        acts={
          <>
            <button type="button" onClick={() => engine.whoGets.happens({ is: 'types' })}>
              Type
            </button>
            <button type="button" onClick={engine.whoGets.notNow}>
              Not now
            </button>
          </>
        }
      >
        Ask me. They hear nothing.
      </Says>
    </>
  )
}
/** It has it, or you're still signing it. */
export const YourQuestion = ({ words, isLarge }: { words: string; isLarge: boolean }) => (
  <>
    <YourWords letters={YOUR_LETTERS[isLarge ? 'page' : 'small']}>{words}</YourWords>
    <p className="stage-low" role="status">
      {THEY_HEAR_NOTHING}
    </p>
  </>
)

/** You pressed your key while your hands were up. Nobody guesses, so it's asked. */
export function WhoseIsIt({ on: { names, seats }, words }: { on: OnStage; words: string }) {
  const engine = useEngine(),
    { is } = engine.whoGets
  return (
    <>
      <YourWords letters={YOUR_LETTERS.small}>{words}</YourWords>
      <Says
        acts={
          <>
            <button type="button" onClick={() => is('theirs')}>
              {theirLabel(names, seats.length)}
            </button>
            <button type="button" onClick={() => is('only me')}>
              {ONLY_KAKITE}
            </button>
          </>
        }
      >
        Nobody heard it yet. Who’s it for?
      </Says>
    </>
  )
}

/** You pressed Answer, or asked for your turn. Now they hear what you sign. */
export function YourTurn({ on }: { on: OnStage }) {
  const engine = useEngine(),
    keys = useKeysHere(),
    hasAsked = Boolean(on.now.wants)
  return (
    <>
      <Before on={on} />
      {hasAsked ? (
        <Says more="I wait for your hands.">Your turn.</Says>
      ) : (
        <Says
          acts={
            <>
              <button type="button" onClick={engine.whoGets.key}>
                <MessageCircleQuestion size={19} aria-hidden />
                Ask Kakite
                {keys.length > 0 && <Keys says={[...keys]} />}
              </button>
              <button type="button" onClick={engine.whoGets.notNow}>
                Not now
              </button>
            </>
          }
        >
          Sign, and they hear it.
        </Says>
      )}
    </>
  )
}

/** What Kakite said to you. Nobody heard it, and where your words go from now on stands under it. */
export function Answer({ on, it, card }: { on: OnStage; it: Its; card?: ReactNode }) {
  const { gets, names, seats } = on,
    { wasOff, words } = (gets.to === 'people' && gets.after) || {}
  return (
    <div className="stage-answer">
      {/* What it understood. If that's wrong, the answer is too, and you see why. */}
      {words && (
        <p className="stage-asked" dir="auto">
          <b>You</b> {words}
        </p>
      )}
      {it.isCard && card ? card : it.isYours ? <Kept it={it} /> : <Answered it={it} />}
      <p className="stage-nobody">
        <Check size={20} strokeWidth={3} aria-hidden />
        <span>
          <b>Nobody heard it.</b> {wasOff ? 'Your camera is off again.' : nextGoes(names, seats.length)}
        </span>
      </p>
    </div>
  )
}
const Answered = ({ it: { says, more, acts, undo } }: { it: Its }) => {
  const box = useFits<HTMLDivElement>(32, 18)
  return (
    <>
      <p className="stage-who">
        <b>Kakite</b>
      </p>
      <div className="stage-fits" ref={box}>
        <p className="stage-kakite" dir="auto">
          {says}
        </p>
      </div>
      {more && more.length > 0 && <p className="stage-low">{more.join(' · ')}</p>}
      {(acts?.length || undo) && (
        <div className="stage-acts">
          {acts?.map((way) => (
            <button key={way.says} type="button" data-main={way.isMain ? '' : undefined} onClick={way.does}>
              {way.says}
            </button>
          ))}
          {undo && <Back undo={undo} />}
        </div>
      )}
    </>
  )
}
/** Something of yours it keeps from now on, in your letters. */
const Kept = ({ it: { says, small, undo } }: { it: Its }) => (
  <div className="stage-kept">
    <div>
      {small && <small>{small}</small>}
      <p dir="auto">{says}</p>
    </div>
    {undo && <Back undo={undo} />}
  </div>
)
const Back = ({ undo }: { undo: () => void }) => (
  <button type="button" className="stage-back" aria-label="Undo" title="Undo" onClick={undo}>
    <Undo2 size={22} aria-hidden />
  </button>
)
