// Kakite beside a call: what they say is signed next to it, and what you sign is said in it.
// At the top of the screen there's only as much as is needed right now. What's private stays away: others may see this screen too.
import { baseOf, languageName } from '@kakite/core/languages'
import { nameOf, saidBy, SOMEONE } from '@kakite/core/talk/people'
import type { Talk, TalkNow, Theirs, Yours } from '@kakite/core/talk/talk'
import { asFault } from '@kakite/core/faults'
import { agreedToSign, toDoIn } from '@kakite/core/talk/kept'
import { keepAgain, keepIt, lookedAt, putAfter, throwAway, useAfters, whatWeAgreed } from '@kakite/ui/kept-talks'
import { shortly } from '@kakite/ui/short-name'
import { useAudience } from '@kakite/ui/audience'
import { notEvery, NOTHING_AGREED } from '@kakite/ui/places/kept-talk'
import { useNote } from '@kakite/ui/frame/note'
import { inTheWay, Loud, useSigner } from '@kakite/ui/frame/in-the-way'
import { SignsContext, Stand } from '@kakite/ui/frame/signer'
import { TalkCamera } from '@kakite/ui/frame/talk-camera'
import {
  colourOf,
  Dot,
  HOW,
  howLong,
  LOST_NOT,
  whoAsks,
  WhoIsIt,
  whyMissed,
  type AsksWho,
} from '@kakite/ui/frame/talk-people'
import { useStands, type Size } from '@kakite/ui/signs'
import { useWays } from '@kakite/ui/me'
import { useTalks } from '@kakite/ui/talks'
import { namesNow } from '@kakite/ui/things'
import { SwitchSetting } from '@kakite/ui/parts/settings'
import { timeOf } from '@kakite/ui/when'
import { Pick } from '@kakite/ui/places/languages'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Ellipsis, Hand, X } from 'lucide-react'
import {
  isValidElement,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Call } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { AppIcon } from './app-icon.tsx'
import { OneLine, Type } from './line.tsx'
import { MayISign } from './may-i-sign.tsx'
import type { Act } from './now.ts'
import { lateIn, type useCall } from './use-call.ts'

type Calls = ReturnType<typeof useCall>
const SIGNS = 'Signing your call',
  NOT_YET = 'Not hearing it yet'

/* ---------- at the top of the screen ---------- */

/** Only then does it take the keyboard from the app they're in. */
export const useKeyboard = (is: boolean) =>
  useEffect(() => {
    if (!is) return
    void mac.ask('typing', true)
    return () => void mac.ask('typing', false)
  }, [is])

type Opened = 'more' | 'type' | 'names' | 'language' | 'who' | AsksWho
/** So many of the last things they said can be put right here. */
const LAST_SAID = 3
export function InCall({
  call,
  waits,
  isInKakite,
  open,
}: {
  call: Calls
  /** How much waits for their yes. */ waits: number
  /** Kakite's own window is in front, so their hands are for Kakite. */ isInKakite: boolean
  open: (path: string) => void
}) {
  const { now, talkNow } = call,
    { keeps } = useWays(),
    isDeaf = Boolean(now?.isAsked || talkNow?.deaf || talkNow?.phase === 'opening'),
    [opened, setOpened] = useState<Opened>(),
    shut = () => setOpened(undefined),
    [waited] = useState(waits),
    types = opened === 'type' || opened === 'names' || typeof opened === 'object'
  useKeyboard(types)
  const audience = useAudience()
  const [review, setReview] = useState<{ id: Yours['id']; audience: typeof audience }>()
  if (!now) return null
  const {
    talk,
    call: { name },
  } = now
  if (now.isPuttingIn)
    return (
      <p className="strip" role="status">
        <span className="spinner" aria-hidden />
        <span className="line">One moment. The sound comes right back.</span>
      </p>
    )
  const asks = <Asks call={call} />
  if (!talk || !talkNow) return asks
  if (opened) {
    return (
      <div className="call-more">
        <p className="call-head">
          <b>
            {typeof opened === 'object'
              ? whoAsks(opened)
              : {
                  more: `Your call in ${name}`,
                  type: 'Type to them',
                  names: 'Who’s there, and what’s it about?',
                  language: 'What do they speak?',
                  who: 'Who’s talking?',
                }[opened]}
          </b>
          <button type="button" className="shuts" aria-label="Close" onClick={shut}>
            <X size={19} aria-hidden />
          </button>
        </p>
        {opened === 'type' && (
          <Type
            says="Type to them, and they hear it"
            take={(words) => {
              if (!now.speaks) void call.speak()
              talk.tell(words)
              shut()
            }}
          />
        )}
        {opened === 'names' && (
          <Type
            says="Dr Okafor, about the Lagos site"
            take={(words) => {
              call.tellNames(words)
              shut()
            }}
          />
        )}
        {opened === 'language' && (
          <WhatLanguage
            has={talkNow.language}
            pick={(language) => {
              talk.speaks(language)
              shut()
            }}
          />
        )}
        {(opened === 'who' || typeof opened === 'object') && (
          <WhoTalks talk={talk} now={talkNow} opened={opened} open={setOpened} close={shut} />
        )}
        {opened === 'more' && (
          <div className="part-here">
            {waits > 0 && (
              <Row
                says={waits === 1 ? '1 thing waits for your yes' : `${waits} things wait for your yes`}
                does={() => {
                  shut()
                  open('/home')
                }}
              />
            )}
            <SwitchSetting
              name="Speak for me"
              why="They hear you when you sign."
              on={now.speaks}
              change={(is) => {
                shut()
                if (is) void call.speak()
                else call.quiet()
              }}
            />
            {now.speaks && talkNow.people.length > 1 && (
              <Row
                isNow
                says="Get my turn"
                does={() => {
                  shut()
                  talk.myTurn()
                }}
              />
            )}
            {talkNow.lines.length > 0 && (
              <Row
                isNow
                says="What did I miss?"
                does={() => {
                  shut()
                  talk.missed()
                }}
              />
            )}
            {keeps !== 'never' &&
              !talkNow.isForgetting &&
              !talkNow.lines.some((one) => one.by === 'you' && one.tellsKept) && (
                <Row
                  isNow
                  says="Tell them I keep the words"
                  does={() => {
                    shut()
                    if (!now.speaks) void call.speak()
                    talk.sayKept()
                  }}
                />
              )}
            <Row says="Type to them" does={() => setOpened('type')} />
            {talkNow.people.length > 1 && <Row says="Who’s talking?" does={() => setOpened('who')} />}
            <Row says="Who’s there, and what’s it about?" does={() => setOpened('names')} />
            <Row says={`They speak ${languageName(baseOf(talkNow.language))}`} does={() => setOpened('language')} />
            <Row
              isNow
              says="Stop signing this call"
              does={() => {
                shut()
                call.stop('stopped')
              }}
            />
            <Row
              isNow
              says={`Never in ${name}`}
              does={() => {
                shut()
                call.away()
              }}
            />
          </div>
        )}
      </div>
    )
  }
  const late = lateIn(talkNow),
    more = (
      <button
        type="button"
        className="dots"
        aria-label="More"
        title="More"
        data-news={waits > waited ? '' : undefined}
        onClick={() => setOpened('more')}
      >
        <Ellipsis size={21} aria-hidden />
      </button>
    )
  return (
    <>
      {now.asks ? (
        asks
      ) : late ? (
        audience.sharing && (review?.id !== late.id || review.audience !== audience) ? (
          <OneLine
            key={late.id}
            is="line"
            says="They can hear you now. A message is waiting."
            acts={[
              { says: 'Show message', does: () => setReview({ id: late.id, audience }) },
              { says: 'No', does: () => call.late(late.id, false) },
            ]}
            stays="waits"
            next={() => call.late(late.id, false)}
          />
        ) : (
          <OneLine
            key={late.id}
            is="line"
            says={`They can hear you now. Shall I still say “${shortly(late.words)}”?`}
            acts={[
              { says: 'Say it', does: () => call.late(late.id, true) },
              { says: 'No', does: () => call.late(late.id, false) },
            ]}
            stays="waits"
            next={() => call.late(late.id, false)}
          />
        )
      ) : (
        <Hinders call={call} talk={talk} now={talkNow} pick={() => setOpened('language')} />
      )}
      {now.speaks && isInKakite && (
        <p className="call-rest">
          <span>What you sign here is for me. Click your call to talk to them</span>
          <i aria-hidden />
          <span>{more}</span>
        </p>
      )}
      {now.speaks && !isInKakite ? (
        <div className="mac-camera">
          <TalkCamera
            talk={talk}
            type={() => setOpened('type')}
            says={{
              signing: talkNow.lines.at(-1)?.by === 'them' ? 'They’re waiting for you' : 'Watching you sign',
              waiting: <Waiting talk={talk} now={talkNow} call={now.call} isDeaf={isDeaf} />,
            }}
          />
          {more}
        </div>
      ) : (
        !now.speaks && (
          <p className="call-rest">
            <span>{isDeaf ? NOT_YET : SIGNS}</span>
            <i aria-hidden />
            <span>
              <Loud talk={talk} isOn={!isDeaf} />
              {more}
            </span>
          </p>
        )
      )}
    </>
  )
}
/** Which language they speak, and whose voice is whose. The same in a call and in a video. */
export const WhatLanguage = ({ has, pick }: { has: string; pick: (language: string) => void }) => (
  <div className="part-here">
    <Pick has={[has]} pick={pick} />
  </div>
)
export function WhoTalks({
  talk,
  now,
  opened,
  open,
  close,
}: {
  talk: Talk
  now: TalkNow
  opened: 'who' | AsksWho
  open: (whose: AsksWho) => void
  close: () => void
}) {
  const client = useQueryClient()
  if (typeof opened === 'object')
    return (
      <div className="part-here">
        <WhoIsIt talk={talk} people={now.people} asked={opened} close={close} names={namesNow(client)} />
      </div>
    )
  return (
    <div className="part-here">
      <div className="who-list">
        {now.people.map((person) => (
          <button key={person.id} type="button" className="item bare" onClick={() => open({ person })}>
            <Dot person={person} />
            <span>
              <b>{nameOf(person)}</b>
            </span>
            <ChevronRight size={20} aria-hidden />
          </button>
        ))}
      </div>
      {now.lines
        .filter((one): one is Theirs => one.by === 'them' && !one.isDraft && talk.canFix(one.id))
        .slice(-LAST_SAID)
        .map((one) => (
          <button key={one.id} type="button" className="item bare" onClick={() => open({ lines: [one] })}>
            <span>
              <b className="one-line" dir="auto">
                {one.words}
              </b>
              <small style={colourOf(saidBy(now, one)?.person)}>{saidBy(now, one)?.name ?? SOMEONE}</small>
            </span>
            <ChevronRight size={20} aria-hidden />
          </button>
        ))}
    </div>
  )
}
/** `isNow`: it happens at once, and nothing opens. */
export const Row = ({ says, does, isNow }: { says: string; does: () => void; isNow?: boolean }) => (
  <button type="button" className="item bare" onClick={does}>
    <span>
      <b>{says}</b>
    </span>
    {!isNow && <ChevronRight size={20} aria-hidden />}
  </button>
)

/** Beside your picture, while your hands rest. */
function Waiting({
  talk,
  now: { lines, turn },
  call: { hearsUs, name },
  isDeaf,
}: {
  talk: Talk
  now: TalkNow
  call: Call
  isDeaf: boolean
}) {
  const saying = lines.findLast((one): one is Yours => one.by === 'you'),
    last = lines.at(-1)
  if (saying?.is === 'saying') return <>Saying: {saying.words}</>
  if (turn === 'listening' && last?.by === 'them' && last.words.trim().endsWith('?')) return 'They’re waiting for you'
  // Whoever never talks is muted there already, out of habit. Then nobody would hear Kakite either, and it can't tell.
  if (hearsUs && !saying && !isDeaf)
    return (
      <>
        Sign, and they hear you<small>Don’t be muted in {name}. I’m silent until you sign.</small>
      </>
    )
  return (
    <span className="call-waits">
      <Loud talk={talk} isOn={!isDeaf} />
      {isDeaf ? NOT_YET : SIGNS}
    </span>
  )
}

/** One question at a time, and each of them only once in a call. */
function Asks({ call }: { call: Calls }) {
  const { now, close, stop } = call
  if (!now?.asks) return null
  const {
    call: { id, name, logo, microphone },
    asks,
    isOver,
  } = now
  if (asks === 'signs')
    return (
      <MayISign
        icon={<AppIcon id={id} name={name} logo={logo} />}
        isOwnIcon={!logo}
        name={name}
        why={`A call in ${name}`}
        says="Shall I sign it to you?"
        yes={call.signs}
        notNow={() => stop()}
        never={call.away}
      />
    )
  const lines: Record<typeof asks, { says: string; small?: string | undefined; acts: Act[] }> = {
    speaks: {
      says: 'Shall I speak for you in here too?',
      small: microphone && `${name} uses ${microphone} now, so they may hear your room.`,
      acts: [
        {
          says: 'Always',
          does: () => {
            void call.set({ speaks: 'always' })
            void call.speak()
          },
        },
        { says: 'Only this call', does: () => void call.speak() },
        { says: 'No', does: close },
      ],
    },
    password: {
      says: now.hasFailed
        ? 'That didn’t work.'
        : isOver
          ? 'Shall I put my microphone in now? The Mac asks for your password once, and its sound stops for a moment.'
          : 'For that I need my own microphone in this Mac. It asks for your password once, and its sound stops for a moment.',
      acts: [
        { says: now.hasFailed ? 'Try again' : 'Put it in', does: () => void call.putIn() },
        ...(isOver ? [] : [{ says: 'After the call', does: call.later }]),
      ],
    },
    same: {
      says: `You’re back in ${name}. Is it the same call?`,
      small: 'Until you say so, I’m silent.',
      acts: [
        { says: 'The same one', does: call.same },
        { says: 'Another one', does: call.another },
      ],
    },
    stopped: {
      says: 'I stopped signing this call.',
      acts: [
        { says: 'Go on', does: call.begin },
        { says: `Never in ${name}`, does: call.away },
      ],
    },
  }
  return (
    <OneLine
      key={`${asks} ${now.hasFailed}`}
      is="line"
      {...lines[asks]}
      stays={asks === 'stopped' ? 'long' : 'waits'}
      next={
        asks === 'password' && !isOver
          ? () => call.quiet(true)
          : asks === 'stopped'
            ? close
            : asks === 'same'
              ? () => call.quiet(true)
              : close
      }
    />
  )
}

/** What stands in it, small words too. */
const wordsIn = (it: ReactNode): string =>
  typeof it === 'string' || typeof it === 'number'
    ? String(it)
    : Array.isArray(it)
      ? it.map(wordsIn).join('')
      : isValidElement<{ children?: ReactNode }>(it)
        ? ` ${wordsIn(it.props.children)}`
        : ''
/** Kakite's own line can be signed too, by the signer that's for Kakite's own words. */
const SignLine = ({ words }: { words: string }) => {
  const { signTo } = use(SignsContext)
  return (
    <button
      type="button"
      className="shuts"
      aria-label="Sign it to me"
      title="Sign it to me"
      onClick={() => void signTo(words, { isPressed: true, whole: true })}
    >
      <Hand size={19} aria-hidden />
    </button>
  )
}
export const line = (
  says: ReactNode,
  acts: [string, () => void][] = [],
  /** One of what can be pressed signs it already. */ isSigned = false,
) => (
  <p className="strip tall" role="status">
    <span className="line">{says}</span>
    {!isSigned && <SignLine words={wordsIn(says).trim()} />}
    {acts.map(([name, does], i) => (
      <button key={name} type="button" className={i ? 'dark' : 'dark white'} onClick={does}>
        {name}
      </button>
    ))}
  </p>
)
/** The call is over. It stays until they answer, because without a yes the words are gone. Nothing of them stands here until they ask for it: others may still see this screen. */
export const useAfterCall = () => useAfters().find(({ is }) => is === 'asked' || is === 'kept')
export function AfterCall({ open }: { open: (path: string) => void }) {
  const client = useQueryClient(),
    tell = useNote(),
    one = useAfterCall(),
    /** Two calls in a row, and it has to say which one it means. */ isOneOfSome =
      useAfters().filter(({ is }) => is === 'asked').length > 1,
    { signTo, close: stopSigning } = use(SignsContext),
    [reading, setReading] = useState<Talk>(),
    [wrong, setWrong] = useState<{ of: Talk; says: string }>()
  if (!one) return null
  const { talk, is, id, its, isUntold, isEvery, unsafe } = one,
    { app, agreed } = its,
    at = isOneOfSome ? `${timeOf(one.its.ended)}. ` : ''
  /** What came out of it, also when they won't keep a word. It's signed, because that's what they asked for. */
  const agree = async () => {
    const signs = (it: typeof its) => void signTo(agreedToSign(it) || NOTHING_AGREED, { isPressed: true, whole: true })
    if (agreed) return signs(its)
    setReading(talk)
    setWrong(undefined)
    try {
      const found = await whatWeAgreed(client, its)
      void putAfter(client, talk, (now) => ({ ...now, agreed: found }))
      signs({ ...its, agreed: found })
    } catch (error) {
      setWrong({ of: talk, says: asFault(error).says })
    }
    setReading(undefined)
  }
  if (is === 'kept' && unsafe)
    return (
      <OneLine
        key={`${id} not`}
        is="line"
        says={unsafe.says}
        acts={[{ says: 'Try again', does: () => void keepAgain(client, one) }]}
        stays="waits"
        next={() => lookedAt(talk)}
      />
    )
  if (is === 'kept')
    return (
      <OneLine
        key={id}
        is="line"
        says="It’s in your Library"
        mark="done"
        acts={[
          {
            says: 'Open it',
            does: () => {
              lookedAt(talk)
              open(`/library/${id}`)
            },
          },
        ]}
        stays="long"
        next={() => lookedAt(talk)}
      />
    )
  const toDo = toDoIn(its),
    found = agreed && [agreed.short || (toDo.length ? '' : NOTHING_AGREED), ...toDo].filter(Boolean).join(' ')
  return line(
    <>
      Keep the words of {app ? `your call in ${app}` : 'this call'}?
      <small>
        {at}
        {reading === talk
          ? 'Reading what was said'
          : wrong?.of === talk
            ? wrong.says
            : (found ??
              (isEvery
                ? 'You want every one kept, but nobody told them this time, so I ask.'
                : `If you don’t, they’re gone.${isUntold ? ' Nobody told them that you may keep them.' : ''}`))}
      </small>
    </>,
    [
      ['Keep them', () => void keepIt(client, one)],
      [
        agreed ? 'Sign it' : 'What did we agree?',
        () => {
          if (reading !== talk) void agree()
        },
      ],
      ...(isEvery || agreed
        ? []
        : [['Every time', () => void keepIt(client, one, (why) => tell(notEvery(why, open)))] as [string, () => void]]),
      [
        'Throw them away',
        () => {
          stopSigning()
          throwAway(client, one)
        },
      ],
    ],
    Boolean(agreed),
  )
}
/** What gets in the way. That nobody can hear them comes first: they can't notice it themselves. Without a `call` it's a video, and nobody there hears them anyway. */
export function Hinders({ call, talk, now, pick }: { call?: Calls; talk: Talk; now: TalkNow; pick: () => void }) {
  const it = call?.now,
    signs = useSigner(now.signer),
    { deaf, getting, language, lines } = now,
    last = lines.at(-1),
    its = languageName(baseOf(language))
  if (now.missed) {
    const { missed } = now,
      why = missed.is === 'not' ? missed.why : undefined
    return line(
      <>
        {missed.is === 'here'
          ? missed.words
          : missed.is === 'reading'
            ? 'One moment'
            : whyMissed({ why, isForgetting: now.isForgetting })}
        <small>{missed.is === 'here' && missed.lostNot ? LOST_NOT : howLong(missed.since)}</small>
      </>,
      [
        ...(why
          ? ([
              ['Try again', talk.missed],
              ['Sign the last words', talk.lastWords],
            ] satisfies [string, () => void][])
          : []),
        ['Close', talk.knowsIt],
      ],
    )
  }
  if (it?.isAsked) return line('The Mac asks if I may hear the call. Press Allow.')
  if (call && it?.speaks && it.call.also && it.call.also !== it.alsoIsFine)
    return line(
      <>
        {it.call.also} hears through my microphone too, so I’m silent.
        <small>Pick another microphone in one of them.</small>
      </>,
      [['Both may hear it', call.alsoIsFine]],
    )
  if (it?.speaks && it.call.gone && last?.by === 'you' && last.is === 'press')
    return line(
      <>
        {it.call.name} doesn’t hear anybody right now, so this waits.<small>Are you muted there?</small>
      </>,
    )
  if (it?.speaks && it.picksAnother)
    return line(
      <>
        They can’t hear you yet. In {it.call.name}, pick “Kakite” as the microphone.
        {it.call.microphone && <small>It uses {it.call.microphone} now, so they hear your room.</small>}
      </>,
      last?.by === 'you' ? [['Copy it for the chat', () => void mac.ask('copy', last.words)]] : [],
    )
  if (last?.by === 'you' && last.is === 'read')
    return line(last.why ? 'They can’t hear this one.' : `I have no voice for ${its}.`, [
      ['Copy it for the chat', () => void mac.ask('copy', last.words)],
    ])
  if (deaf?.code === 'may-not-hear')
    return line(deaf.says, [['Show me the switch', () => void mac.ask('openHearingSwitch')]])
  if (deaf?.code === 'cant-hear-that') return line(`I can’t hear ${its} here.`, [['Another language', pick]])
  if (deaf) return line(deaf.says, deaf.again ? [['Try again', talk.open]] : [])
  if (getting !== undefined) return line(`Getting ${its} ready on this Mac. ${Math.round(getting * 100)}%`)
  const other = inTheWay(talk, now, signs, pick, !call)
  return other ? line(other.says, other.acts) : null
}

/* ---------- beside the call ---------- */

/** As in over.css. */
const WIDE: Record<Size, number> = { small: 230, middle: 290, big: 420 },
  FROM_BELOW = 18
/** In the middle of the free room, on the side that has more of it. Where neither has enough, they stand in the corner, and can be dragged. */
function roomFor(wide: number, { left, right }: { left: number; right: number }) {
  const room = Math.max(left, right)
  if (room < wide) return 'nowhere' as const
  const aside = (room - wide) / 2
  return { right: right >= left ? aside : innerWidth - wide - aside, bottom: FROM_BELOW }
}

/** Nobody has said anything for so long, and it's all been signed. They stand there only while they're needed. */
const LEAVES_AFTER_MS = 10_000
/** "Sign it shorter" says several sentences at once. The words above the newest one stay few. */
const MOST_ABOVE = 1
/** `beside`: how much is free next to the app's own window. `isRead`: nobody signs it, so there are only the words. */
export function CallSigner({
  talkNow: now,
  beside: freeOf,
  close,
  isPlayed = false,
  isRead = false,
  isHidden,
  stands,
}: {
  talkNow: TalkNow | undefined
  beside: () => Promise<{ left: number; right: number } | null>
  close: () => void
  /** A video, so one voice alone needs no name. */ isPlayed?: boolean
  isRead?: boolean
  /** Kakite signs something of its own. There's room for one. */ isHidden: boolean
  stands: (is: boolean) => void
}) {
  const { how } = useTalks(),
    signer = now?.signer,
    its = useSigner(signer),
    room = useRef<HTMLDivElement>(null)
  const theirs = (now?.lines ?? []).filter((one): one is Theirs => one.by === 'them'),
    newest = theirs.at(-1),
    isThere = Boolean(its?.isThere && its.phase !== 'done' && its.phase !== 'words')
  const isNamed = !isPlayed || (now?.people.length ?? 0) > 1
  // What's written last isn't always what's being signed. Then both are there.
  const signed =
      isThere && its ? theirs.filter((one) => one.signed && one.signed.from <= its.at && its.at < one.signed.to) : [],
    shown = newest ? [...signed.filter((one) => one !== newest).slice(-MOST_ABOVE), newest] : []
  const [leftAt, setLeftAt] = useState<string>(),
    last = newest && `${newest.id} ${newest.words}`,
    isResting = !isThere && its?.phase !== 'coming' && !newest?.isDraft
  useEffect(() => {
    if (!isResting || !last) return
    const timer = setTimeout(() => setLeftAt(last), LEAVES_AFTER_MS)
    return () => clearTimeout(timer)
  }, [isResting, last])
  const isHere = !isHidden && shown.length > 0 && (leftAt !== last || !isResting)
  useEffect(() => {
    stands(isHere)
    return () => stands(false)
  }, [stands, isHere])
  // Off the app's own window, if there's room for them.
  const look = useEffectEvent(() => freeOf()),
    { size } = useStands(),
    [beside, setBeside] = useState<{ right: number; bottom: number } | 'nowhere'>()
  useEffect(() => {
    if (!isHere) return
    let isStill = true
    void look()
      .catch(() => null)
      .then((free) => {
        if (isStill) setBeside(free ? roomFor(WIDE[size], free) : 'nowhere')
      })
    return () => {
      isStill = false
      setBeside(undefined)
    }
  }, [isHere, size])
  useLayoutEffect(() => {
    if (beside && isHere && signer) room.current?.replaceChildren(signer.canvas)
  }, [beside, isHere, signer])
  if (!isHere || !beside) return null
  return (
    <Stand
      isInCall
      beside={beside === 'nowhere' ? undefined : beside}
      room={room}
      isComing={!isRead && its?.phase !== 'words'}
      isThere={isThere}
      close={close}
      says={
        <div className="call-says" role="log" aria-label="What they say">
          {shown.map((one) => {
            const by = now && saidBy(now, one),
              who = [isNamed && (by?.name ?? SOMEONE), how && one.how && HOW[one.how]].filter(Boolean).join(', ')
            return (
              <p key={one.id} data-draft={one.isDraft ? '' : undefined} dir="auto">
                {who && (
                  <>
                    <strong style={colourOf(by?.person)}>
                      {who[0]!.toUpperCase()}
                      {who.slice(1)}:
                    </strong>{' '}
                  </>
                )}
                {one.english ?? one.words}
              </p>
            )
          })}
        </div>
      }
    />
  )
}
