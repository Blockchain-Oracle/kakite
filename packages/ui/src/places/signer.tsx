// The signer: who signs to you, how big, how fast and where, and whether I answer in signs at all.
import { asFault } from '@kakite/core/faults'
import type { AnswersIn, Signer, SomeWays } from '@kakite/core/ways'
import { Hand } from 'lucide-react'
import { use, useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import type { Side, Size } from '../engine/signs.ts'
import { useStands } from '../use/signs.ts'
import { useNote } from '../use/note.ts'
import { SignsContext } from '../frame/signer.tsx'
import { Button } from '../parts/button.tsx'
import { Choice } from '../parts/pick.tsx'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { useEngine } from '../use/provider.tsx'
import { useWays } from '../use/me.ts'

const NAMES = { two: 'Ada', three: 'Lena', one: 'Tobi' } as const satisfies Record<Signer, string>
const SIZES: [Size, string][] = [
  ['small', 'Small'],
  ['middle', 'Normal'],
  ['big', 'Big'],
]
const SPEEDS = [
  ['usual', 'Normal'],
  ['slower', 'Slower'],
] as const
const ANSWERS: [AnswersIn, string][] = [
  ['both', 'Signs and words'],
  ['signs', 'Signs'],
  ['words', 'Words'],
]
const SIDES: [Side, string][] = [
    ['left', 'Left'],
    ['right', 'Right'],
  ],
  PUT: ['put', string] = ['put', 'Where I put them']
/** Long enough to see how big, how fast and where. */
const SHOWS = 'This is me. I stand here, and I sign this fast.'

export function SignerPart() {
  const engine = useEngine(),
    note = useNote(),
    ways = useWays(),
    stands = useStands(),
    { signTo } = use(SignsContext)
  const change = (to: SomeWays) => void engine.me.setWays(to).catch((error) => note({ words: asFault(error).says }))
  const cast = (Object.keys(NAMES) as Signer[]).map((who): [Signer, ReactNode] => [
      who,
      <Greets key={who} who={who} isChosen={ways.signer === who} />,
    ]),
    isPut = stands.right !== undefined
  return (
    <>
      <Choice
        name="Who signs to you"
        className="cast"
        of={cast}
        now={ways.signer}
        change={(signer) => change({ signer })}
      />
      <p className="tip">
        A computer makes them, from Sign-Speak. They sign in American Sign Language, and they get things wrong
        sometimes.
      </p>
      <p className="gap foot">
        <Button look="plain" onClick={() => void signTo(SHOWS, { whole: true })}>
          <Hand size={19} aria-hidden />
          Show me
        </Button>
      </p>
      <Setting name="How I answer">
        <Choice name="How I answer" of={ANSWERS} now={ways.answers} change={(answers) => change({ answers })} />
      </Setting>
      <SwitchSetting
        name="Words under the signer"
        why="Names, days and numbers can come out wrong in signs. The words are always right"
        on={ways.beside}
        change={(beside) => change({ beside })}
      />
      <Setting name="How fast">
        <Choice
          name="How fast"
          of={SPEEDS}
          now={ways.slower ? 'slower' : 'usual'}
          change={(to) => change({ slower: to === 'slower' })}
        />
      </Setting>
      <Setting name="How big">
        <Choice name="How big" of={SIZES} now={stands.size} change={(size) => engine.signs.put({ size })} />
      </Setting>
      <div className="wide-only">
        <Setting name="Where they stand" why="You can drag them anywhere">
          <Choice
            name="Where they stand"
            of={isPut ? [...SIDES, PUT] : SIDES}
            now={isPut ? 'put' : (stands.side ?? 'right')}
            change={(to) => {
              if (to !== 'put') engine.signs.put(to)
            }}
          />
        </Setting>
      </div>
    </>
  )
}

/** "Hello. Nice to meet you." It's all of them, moving, so you can see how each one signs. Whoever you come near or choose says it. */
function Greets({ who, isChosen }: { who: Signer; isChosen: boolean }) {
  const film = useRef<HTMLVideoElement>(null),
    was = useRef(isChosen),
    greet = () => {
      const it = film.current
      if (it?.paused) {
        it.currentTime = 0
        void it.play().catch(() => {})
      }
    }
  const chosen = useEffectEvent(greet)
  useEffect(() => {
    if (isChosen && !was.current) chosen()
    was.current = isChosen
  }, [isChosen])
  return (
    <>
      <span className="stage" onPointerEnter={greet}>
        <video ref={film} muted playsInline preload="auto" poster={`/signer/${who}.webp`} aria-hidden tabIndex={-1}>
          <source src={`/signer/${who}.mov`} type='video/mp4; codecs="hvc1"' />
          <source src={`/signer/${who}.webm`} type="video/webm" />
        </video>
      </span>
      {NAMES[who]}
    </>
  )
}
