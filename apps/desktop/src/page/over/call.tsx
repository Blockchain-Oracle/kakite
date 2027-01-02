// Kakite beside a call: what they say is signed next to it, and what you sign is said in it.
// At the top of the screen there's only as much as is needed right now. What's private stays away: others may see this screen too.
import { nameOf, saidBy, SOMEONE } from '@kakite/core/talk/people'
import type { Talk, TalkNow, Theirs, Yours } from '@kakite/core/talk/talk'
import { shortly } from '@kakite/core/kept/thing'
import { Loud } from '@kakite/ui/frame/in-the-way'
import { TalkCamera } from '@kakite/ui/frame/talk-camera'
import { Dot, whoAsks, WhoIsIt, type AsksWho } from '@kakite/ui/frame/talk-people'
import { useAudience } from '@kakite/ui/look/audience'
import { SwitchSetting } from '@kakite/ui/parts/switch'
import { useEngine } from '@kakite/ui/use/provider'
import { ChevronRight, Ellipsis, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Call } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { Hinders } from './hinders.tsx'
import { Line } from '@kakite/ui/moments/line'
import { Type } from './type.tsx'
import type { Act } from '@kakite/ui/moments/line'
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

type Opened = 'more' | 'type' | 'names' | 'who' | AsksWho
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
  if (now.isPuttingIn) return <Line says="One moment. The sound comes right back." isQuiet />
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
            <Row says="Type to them" does={() => setOpened('type')} />
            {talkNow.people.length > 1 && <Row says="Who’s talking?" does={() => setOpened('who')} />}
            <Row says="Who’s there, and what’s it about?" does={() => setOpened('names')} />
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
          <Line
            key={late.id}
            says="They can hear you now. A message is waiting."
            acts={[
              { says: 'Show message', does: () => setReview({ id: late.id, audience }) },
              { says: 'No', does: () => call.late(late.id, false) },
            ]}
            stays="waits"
            gone={() => call.late(late.id, false)}
          />
        ) : (
          <Line
            key={late.id}
            says={`They can hear you now. Shall I still say “${shortly(late.words)}”?`}
            acts={[
              { says: 'Say it', does: () => call.late(late.id, true) },
              { says: 'No', does: () => call.late(late.id, false) },
            ]}
            stays="waits"
            gone={() => call.late(late.id, false)}
          />
        )
      ) : (
        <Hinders call={call} talk={talk} now={talkNow} />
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
/** Whose voice is whose. The same in a call and in a video. */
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
  const engine = useEngine()
  if (typeof opened === 'object')
    return (
      <div className="part-here">
        <WhoIsIt talk={talk} people={now.people} asked={opened} close={close} names={engine.things.namesNow()} />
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
              <small>{saidBy(now, one)?.name ?? SOMEONE}</small>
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
  const { now, close } = call
  if (!now?.asks) return null
  const {
    call: { name, microphone },
    asks,
    isOver,
  } = now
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
    <Line
      key={`${asks} ${now.hasFailed}`}
      {...lines[asks]}
      stays={asks === 'stopped' ? 'long' : 'waits'}
      gone={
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
