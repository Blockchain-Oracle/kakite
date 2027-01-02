// Beside a meeting in another app: whoever signs it to you, and under them a narrow black plate with who talks and what they say. Nothing of yours stands here, so it stays where it is while you answer (rule 42).
import { SAY } from '@kakite/core/talk/steer'
import type { Talk, Theirs } from '@kakite/core/talk/talk'
import { speakerOf, standsBeside, WAITS, type StandsBeside } from '@kakite/core/talk/what-stands-beside'
import { gettingReady } from '@kakite/core/talk/trouble'
import { ChevronDown, Hand, History, Repeat, Turtle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Face } from '../parts/face.tsx'
import { useFits } from '../parts/fits.ts'
import { Menu } from '../parts/menu.tsx'
import { useStays } from '../parts/stays.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'
import { Note } from './note.tsx'
import { useOnStage, type OnStage } from './on-stage.ts'
import { MissedHere } from './plate-missed.tsx'
import { PlateStands } from './plate-stands.tsx'
import { Said } from './theirs.tsx'

/** Nobody has said anything for so long, and it's all been signed. Whoever signs is there only while they're needed. */
const LEAVES_AFTER_MS = 10_000
const LETTERS = { one: 25, two: 19, least: 15 } as const
/** More names than this can't be looked through. */
const OFFERED = 4

export function Plate({ talk }: { talk: Talk }) {
  const engine = useEngine(),
    { isOnlyRead = false } = useStore(engine.stage.on),
    on = useOnStage(talk),
    { now, signs, trouble, answer, isYours, signer } = on,
    isForKakite = on.gets.to !== 'people',
    isSigning = signs?.phase === 'coming' || signs?.phase === 'signing' || signs?.phase === 'waiting',
    isNeeded = useStays(isSigning || isYours || isForKakite, LEAVES_AFTER_MS),
    stands = standsBeside({
      now,
      signsAt: isSigning ? signs.at : undefined,
      isYours: isYours || isForKakite,
      hasAnswer: Boolean(answer && !answer.isCard),
      hasTrouble: Boolean(trouble),
    }),
    isThere = Boolean(signer) && isNeeded && !isOnlyRead,
    asksWho = stands.is === 'theirs' && !isOnlyRead && asksAbout(now, stands.lines),
    only =
      stands.is === 'theirs' && stands.lines.length < 2 && !asksWho ? (
        <button type="button" className="plate-only" onClick={() => engine.stage.onlyReads(!isOnlyRead)}>
          {isOnlyRead ? 'Sign it again' : 'Only the words'}
        </button>
      ) : undefined
  return (
    <PlateStands name="What they say" says={stands.is} signer={signer} isThere={isThere}>
      {only}
      {stands.is === 'missed' ? (
        <MissedHere on={on} />
      ) : (
        <div className="plate-words">
          <Stands on={on} it={stands} asksWho={asksWho} />
        </div>
      )}
      <Foot on={on} it={stands} />
    </PlateStands>
  )
}

/** Somebody nobody has named, and they've hardly said anything yet. Later the little arrow beside them does the same, and “Only the words” stands there again. */
const ASKED_FOR = 2
function asksAbout(now: OnStage['now'], [line, second]: readonly Theirs[]) {
  if (!line || second) return false
  const { isNew, person } = speakerOf(now, line)
  return (
    isNew &&
    person !== undefined &&
    now.lines.filter((one) => one.by === 'them' && one.voice === person.id).length <= ASKED_FOR
  )
}

/* ---------- what's said ---------- */

function Stands({ on, it, asksWho }: { on: OnStage; it: StandsBeside; asksWho: boolean }) {
  const { now, trouble, answer } = on,
    behind = trouble?.is === 'late' && now.behind ? trouble : undefined
  if (behind) return <p className="plate-wait">{behind.says}</p>
  switch (it.is) {
    case 'theirs':
      return (
        <>
          <Lines on={on} lines={it.lines} asksWho={asksWho} />
          {it.waits && <p className="plate-later">{WAITS[it.waits]}</p>}
          {trouble && trouble.is !== 'together' && <Note on={on} it={trouble} />}
        </>
      )
    case 'answer':
      return (
        <div className="plate-one" role="status">
          <span className="plate-kakite" aria-hidden>
            <Hand size={22} />
          </span>
          <b>Kakite</b>
          <p dir="auto" data-yours={answer?.isYours ? '' : undefined}>
            {answer?.says}
            {answer?.more && answer.more.length > 0 && <small>{answer.more.join(' · ')}</small>}
          </p>
          {(answer?.acts || answer?.undo) && (
            <div className="plate-acts">
              {answer.acts?.map(({ says, does }) => (
                <button key={says} type="button" onClick={does}>
                  {says}
                </button>
              ))}
              {answer.undo && (
                <button type="button" onClick={answer.undo}>
                  Undo
                </button>
              )}
            </div>
          )}
        </div>
      )
    case 'getting ready':
      return <p className="plate-wait">{gettingReady(it.part)}</p>
    default:
      return <p className="plate-wait">They’ll be signed to you here.</p>
  }
}

function Lines({ on, lines, asksWho }: { on: OnStage; lines: readonly Theirs[]; asksWho: boolean }) {
  const box = useFits<HTMLDivElement>(lines.length > 1 ? LETTERS.two : LETTERS.one, LETTERS.least)
  return (
    <div className="plate-fits" ref={box}>
      <div role="log">
        {lines.map((line) => (
          <div key={line.id} className="plate-one" data-two={lines.length > 1 ? '' : undefined}>
            <WhoTalks on={on} line={line} asksWho={asksWho} />
            <div>
              <Said line={line} now={on.now} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Their face and their name. Press it when it's somebody else. */
function WhoTalks({ on: { talk, now }, line, asksWho }: { on: OnStage; line: Theirs; asksWho: boolean }) {
  const engine = useEngine(),
    { name, person, isNew, n } = speakerOf(now, line),
    face = isNew ? (
      <span className="face" data-unknown={n ? 'n' : ''} aria-hidden>
        {n ?? '?'}
      </span>
    ) : (
      <Face name={name} />
    ),
    /** This voice has that name from now on, and had it all along. */
    is = (called: string) => person && talk.name(person.id, { name: called }),
    others = now.people.filter((one) => one.id !== person?.id && one.name),
    names = engine.things
      .namesNow()
      .filter((one) => one !== name && !others.some((other) => other.name === one))
      .slice(0, OFFERED),
    opens = (button: Parameters<typeof Menu>[0]['button'], align: 'start' | 'end') => (
      <Menu
        side="top"
        align={align}
        button={button}
        items={[
          ...others.map((one) => ({
            says: one.name!,
            picture: <Face name={one.name!} />,
            does: () => (talk.canFix(line.id) ? talk.was([line.id], one.id) : is(one.name!)),
          })),
          ...names.map((one) => ({ says: one, picture: <Face name={one} />, does: () => is(one) })),
        ]}
        types={{ says: isNew ? 'Their name' : 'Another name', got: is }}
        more={[isNew && person ? { says: 'That’s me', does: () => talk.name(person.id, { isMe: true }) } : undefined]}
      />
    )
  return (
    <>
      {face}
      <b dir="auto">
        {name}
        {/* A voice is known a moment after its first words. Until then there's nobody to give a name to. */}
        {person && opens(<DownButton />, 'start')}
        {asksWho && opens(<WhosThis />, 'end')}
      </b>
    </>
  )
}
const DownButton = (its: Record<string, unknown>) => (
  <button type="button" {...its} className="plate-down" aria-label="Somebody else is talking">
    <ChevronDown size={17} aria-hidden />
  </button>
)
const WhosThis = (its: Record<string, unknown>) => (
  <button type="button" {...its} className="plate-whos">
    Who’s this?
  </button>
)

/* ---------- what you can press ---------- */

/** They stand there in words, all of them, and nothing is behind “More”. */
function Foot({ on: { talk, now, trouble, answer }, it }: { on: OnStage; it: StandsBeside }) {
  const engine = useEngine(),
    missed = (
      <Key
        Icon={History}
        isOpen={it.is === 'missed'}
        does={() => (it.is === 'missed' ? talk.knowsIt() : talk.missed())}
      >
        What did I miss?
      </Key>
    )
  if (it.is !== 'missed' && (trouble?.is === 'together' || (trouble?.is === 'late' && trouble.acts)))
    return (
      <div className="plate-keys" data-two="">
        {trouble.is === 'together' ? (
          <Key does={talk.oneAtATime}>One at a time, please</Key>
        ) : (
          <Key does={talk.skip}>Skip to now</Key>
        )}
        {missed}
      </div>
    )
  const again = () => {
    if (it.is === 'answer' && answer) talk.tells([answer.says, ...(answer.more ?? [])].join(' '))
    else talk.say(SAY.again)
  }
  return (
    <div className="plate-keys" data-off={now.phase === 'over' ? '' : undefined}>
      <Key Icon={Repeat} does={again}>
        Again?
      </Key>
      {/* The people say these things slower, and give way. Kakite's answer doesn't need it. */}
      {it.is !== 'answer' && (
        <Key Icon={Turtle} does={() => talk.say(SAY.slower)}>
          Slower?
        </Key>
      )}
      {it.is !== 'answer' && (
        <Key Icon={Hand} does={() => engine.stage.wantsTurn(true)}>
          My turn
        </Key>
      )}
      {missed}
    </div>
  )
}
const Key = ({
  Icon,
  isOpen,
  does,
  children,
}: {
  Icon?: LucideIcon
  isOpen?: boolean
  does: () => void
  children: ReactNode
}) => (
  <button type="button" aria-pressed={isOpen} onClick={does}>
    {Icon && <Icon size={19} aria-hidden />}
    <span>{children}</span>
  </button>
)
