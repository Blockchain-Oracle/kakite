// Your side of a meeting in another app, at the camera. One line while you listen. When your hands come up your picture is large there, with what you've said under it and who hears it. What they say stands on the plate beside the meeting (plate.tsx), so neither side takes the other's place (rule 42).
import { onItsWay } from '@kakite/core/talk/what-stands'
import type { Trouble } from '@kakite/core/talk/trouble'
import { inTheWayThere, waiting, type InApp } from '@kakite/core/talk/ways/app'
import { nextGoes, ONLY_KAKITE, theirLabel } from '@kakite/core/talk/who-gets-it'
import { Hand, Keyboard, MessageCircleQuestion } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAudience } from '../look/audience.ts'
import { Shown } from '../moments/lid.tsx'
import { Keys } from '../parts/keys.tsx'
import { Movement, RoomLine } from '../parts/moving-line.tsx'
import { useKeysHere } from '../use/key-says.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { Heard, OnItsWay } from './mine.tsx'
import type { OnStage } from './on-stage.ts'
import { Card, InTheWay, Large, type Press } from './there-looks.tsx'
import { toSign } from './to-sign.ts'
import { TypesHere } from './types.tsx'
import { useCameraTrouble } from './use-trouble.ts'

/** What they hear, and what stands in the chat when you'd rather not cut in. */
const I_WANT = 'I’d like to say something.',
  THEY_HEAR_NOTHING = 'They hear nothing',
  THE_VOICE = { moves: 1 }

export function There({
  on,
  it,
  waits,
  card,
  looks,
}: {
  on: OnStage
  it: InApp
  /** So many things want something from you. None of them comes down over a meeting. */ waits: number
  /** What Kakite answered you, when that's more than a sentence. */ card?: ReactNode
  /** To what waits. */ looks: () => void
}) {
  const engine = useEngine(),
    keys = useKeysHere(),
    { wantsTurn, done } = useStore(engine.stage.on),
    { stands, now, hands, turn, isReading, talk } = on,
    isGoing = Boolean(turn?.begun || isReading || onItsWay(now.lines)),
    camera = useCameraTrouble(hands),
    trouble: Trouble | undefined =
      inTheWayThere(it, now, engine.inApp.ways(it), isGoing) ??
      // Whoever can't be seen can still be heard.
      (camera && {
        ...camera,
        says: 'I can’t see you.',
        more: [camera.says === 'I can’t see you.' ? undefined : camera.says, 'Type, and they still hear you.']
          .filter(Boolean)
          .join(' '),
        acts: [...(camera.acts ?? []), ['Type', () => engine.stage.types(true)]],
      }),
    asksKakite: Press = [
      <>
        <MessageCircleQuestion size={19} aria-hidden />
        Ask Kakite
        {keys.length > 0 && <Keys says={[...keys]} />}
      </>,
      engine.whoGets.key,
    ],
    notNow: Press = ['Not now', engine.whoGets.notNow]

  if (stands.is === 'types')
    return (
      <div className="there" data-look="types">
        <Small on={on} />
        <div>
          <span className="there-gets" data-gets={on.whose}>
            {on.label}
          </span>
          <TypesHere key={stands.to} on={on} to={stands.to} isLarge={false} />
        </div>
      </div>
    )
  if (stands.is === 'asks')
    return stands.at === 'waits' ? (
      <Large
        on={on}
        says="Ask me. They hear nothing."
        more={`In ${it.call.name} they may still see your hands.`}
        acts={[['Type', () => engine.whoGets.happens({ is: 'types' })], notNow]}
      />
    ) : (
      <Large on={on} yours={stands.words} more={THEY_HEAR_NOTHING} />
    )
  if (stands.is === 'whose')
    return (
      <Large
        on={on}
        yours={stands.words}
        more="Nobody heard it yet. Who’s it for?"
        acts={[
          [theirLabel(on.names, on.many), () => engine.whoGets.is('theirs')],
          [ONLY_KAKITE, () => engine.whoGets.is('only me')],
        ]}
      />
    )
  // Kakite's answer is on the plate, where you're looking. Here it says that nobody else got it.
  if (stands.is === 'answer') {
    const asked = on.gets.to === 'people' ? on.gets.after : undefined
    return (
      <>
        {on.answer?.isCard && card}
        <Card
          on={on}
          yours={on.answer?.isCard ? undefined : asked?.words}
          says="Nobody heard it."
          more={asked?.wasOff ? 'Your camera is off again.' : nextGoes(on.names, on.many)}
        />
      </>
    )
  }
  if (trouble) return <InTheWay on={on} it={it} trouble={trouble} />
  if (done) return <Line>{done}</Line>
  if (wantsTurn)
    return (
      <Card
        on={on}
        yours={I_WANT}
        acts={[
          [
            'Say it',
            () => {
              talk.myTurn()
              engine.stage.wantsTurn(false)
              // Whoever lets you in waits for your hands.
              toSign(engine, engine.room.answers)
            },
          ],
          ['Write it in the chat', () => engine.stage.copies(I_WANT)],
          ['Not now', () => engine.stage.wantsTurn(false)],
        ]}
        isMainFirst
      />
    )
  switch (stands.is) {
    case 'signs':
      return (
        <Large
          on={on}
          yours={stands.words}
          foot={
            now.moment === 'saying' ? (
              <p className="there-hears">
                <Movement turn={THE_VOICE} reads /> They hear: <q>One moment, please.</q>
              </p>
            ) : (
              now.moment && <p className="there-hears">They’re waiting for you</p>
            )
          }
        />
      )
    case 'yours':
      return (
        <Large
          on={on}
          yours={<Heard line={stands.line} />}
          long={stands.line.words.length}
          foot={
            <OnItsWay
              key={stands.line.id}
              line={stands.line}
              hasCamera={Boolean(hands)}
              app={it.call.name}
              stop={talk.takeBack}
            />
          }
        />
      )
    case 'taken':
      return (
        <Large
          on={on}
          yours={<s>{stands.words}</s>}
          long={stands.words.length}
          more={stands.isBegun ? 'Stopped. They heard the beginning.' : 'Not said. Sign it again.'}
        />
      )
    case 'your turn':
      return <Large on={on} says="Sign, and they hear it." acts={[asksKakite, notNow]} />
    case 'stopped':
      return (
        <Card on={on} says="I’ve stopped listening." acts={[['Listen again', engine.room.listensAgain]]} isMainFirst />
      )
    case 'went off':
      return (
        <Card
          on={on}
          says="Still listening."
          more="No hands for a while, so your camera is off."
          acts={[['Answer', () => toSign(engine, engine.room.answers)]]}
          isMainFirst
        />
      )
  }
  return (
    <Listens
      on={on}
      name={it.call.name}
      waits={waits}
      looks={looks}
      asksKakite={engine.whoGets.key}
      stops={engine.inApp.leaves}
    />
  )
}

/** Your picture beside the words. With the camera off there's none. */
function Small({ on: { turn } }: { on: OnStage }) {
  const { sharing } = useAudience()
  return turn?.picture && !sharing ? (
    <span className="there-small">
      <Shown picture={turn.picture} />
    </span>
  ) : null
}
const Line = ({ children }: { children: ReactNode }) => (
  <p className="there" data-look="says" role="status">
    {children}
  </p>
)

/** Nobody needs anything from you. It listens, and here's what you can do. */
function Listens({
  on,
  name,
  waits,
  looks,
  asksKakite,
  stops,
}: {
  on: OnStage
  name: string
  waits: number
  looks: () => void
  asksKakite: () => void
  stops: () => void
}) {
  const engine = useEngine(),
    { talk, hands, label, now } = on,
    many = waiting(waits)
  return (
    <div className="there" data-look="line" aria-label={`Your meeting in ${name}`}>
      <Small on={on} />
      <RoomLine talk={talk} className="" />
      <b>{hands ? label : now.phase === 'opening' ? 'One moment' : 'Listening'}</b>
      {many && (
        <button type="button" className="there-waits" onClick={looks}>
          {many}
        </button>
      )}
      {hands ? (
        <button type="button" onClick={asksKakite}>
          Ask Kakite
        </button>
      ) : (
        <button type="button" data-main="" onClick={() => toSign(engine, engine.room.answers)}>
          <Hand size={18} aria-hidden />
          Answer
        </button>
      )}
      <button type="button" onClick={() => engine.stage.types(true)}>
        {!hands && <Keyboard size={18} aria-hidden />}
        Type
      </button>
      <button type="button" onClick={stops}>
        Stop
      </button>
    </div>
  )
}
