'use client'
// What somebody sees who opened a link. They talk or type, and whoever signs reads it. They hear a voice, and read it too. Nothing of it stays on their device.
import { isPhone, makerHere } from '@kakite/core/hearing/ear'
import { browserHears } from '@kakite/core/hearing/browser'
import { baseOf, languageName, LANGUAGES } from '@kakite/core/languages'
import { newVisit, type Visit as Visiting, type VisitNow } from '@kakite/core/link/guest'
import { HERE_MARK, MOST_NAME, type Shown } from '@kakite/core/link/says'
import type { PhoneWay } from '@kakite/core/phone/says'
import { ask } from '@kakite/ui/ask'
import { useWhatCameEarly } from '@kakite/ui/early'
import { Button } from '@kakite/ui/parts/button'
import { SwitchSetting } from '@kakite/ui/parts/settings'
import { Task } from '@kakite/ui/parts/window'
import { Ellipsis, Hand, Mic, MicOff, RotateCcw } from 'lucide-react'
import { Face } from '@kakite/ui/parts/face'
import { Film as LocalFilm } from '@kakite/ui/parts/local-film'
import { GuestFoot, GuestHeadline, GuestNotice } from '../../guest.tsx'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { LINK } from '@kakite/core/link/numbers'
import './visit.css'

const never = () => () => {}
const useCanHear = () => useSyncExternalStore(never, browserHears, () => true)
const useLanguage = () =>
  useSyncExternalStore(
    never,
    () => navigator.language,
    () => 'en',
  )

/* ---------- what this tab remembers, until it's closed ---------- */

type Kept = {
  secret: string
  name: string
  /** Their words aren't kept. That holds after a reload too. */ forget?: boolean
}
const keptAs = (code: string) => `kakite-visit-${code}`
function keptOf(code: string): Kept | undefined {
  try {
    return (JSON.parse(sessionStorage.getItem(keptAs(code)) ?? 'null') as Kept | undefined) ?? undefined
  } catch {
    return undefined
  }
}
const keep = (code: string, it: Kept | undefined) => {
  try {
    if (it) sessionStorage.setItem(keptAs(code), JSON.stringify(it))
    else sessionStorage.removeItem(keptAs(code))
  } catch {
    /* a private window: they knock again after a reload */
  }
}

export function Visit({ code, from }: { code: string; from: string | undefined }) {
  const [visit, setVisit] = useState<Visiting>(),
    [exit, setExit] = useState<'left' | 'over'>(),
    kemi = from ?? 'Somebody'
  const [isLeaving, setIsLeaving] = useState(false)
  useWhatCameEarly()
  useEffect(() => () => visit?.close(), [visit])
  // Drop the live transcript, media, heartbeat and re-entry details together.
  // Opening an expired invitation later has its own page on the server.
  const finish = (why: 'left' | 'over') => {
    keep(code, undefined)
    setIsLeaving(false)
    setExit(why)
    setVisit(undefined)
  }
  const join = (name: string, language: string, talks: boolean, forget: boolean) => {
    const secret = keptOf(code)?.secret ?? crypto.randomUUID()
    keep(code, { secret, name, forget })
    const it = newVisit({
      code,
      secret,
      name,
      language,
      isHere: location.hash === HERE_MARK,
      address: async () => (await ask<PhoneWay>('/api/phone')).address,
    })
    const off = it.listen(() => {
      if (it.now.line !== 'over') return
      off()
      finish('over')
    })
    // All of it in the press: that's the only moment a browser lets a page speak, or asks for the microphone.
    it.wake()
    if (forget) it.forget(true)
    if (talks) it.talks()
    setVisit(it)
  }
  const forgets = (forget: boolean) => {
    visit?.forget(forget)
    const now = keptOf(code)
    if (now) keep(code, { ...now, forget })
  }
  const goes = () => {
    visit?.close(true)
    finish('left')
  }
  const leave = () => {
    if (visit?.now.isWishing && (visit.now.you?.stands === 'in' || visit.now.lines.length)) {
      visit.goes()
      setIsLeaving(true)
    } else goes()
  }
  if (visit && isLeaving)
    return (
      <Tells
        visit={visit}
        kemi={kemi}
        goes={goes}
        stays={() => {
          visit.staysAfterAll()
          setIsLeaving(false)
        }}
      />
    )
  if (exit) return <Left again={exit === 'left' ? () => setExit(undefined) : undefined} />
  return visit ? (
    <There visit={visit} kemi={kemi} leave={leave} forgets={forgets} />
  ) : (
    <Join code={code} kemi={kemi} from={from} join={join} />
  )
}

/** They're going, and whoever signs hasn't heard yet if their words may stay. It goes by itself once they have. */
function Tells({ visit, kemi, goes, stays }: { visit: Visiting; kemi: string; goes: () => void; stays: () => void }) {
  const { is, isWishing, line } = useSyncExternalStore(
      visit.listen,
      () => visit.now,
      () => visit.now,
    ),
    isOver = line === 'over',
    done = useEffectEvent(goes)
  useEffect(() => {
    if (!isWishing && !isOver) done()
  }, [isWishing, isOver])
  return (
    <GuestNotice
      title={
        is.forget
          ? `${kemi} doesn’t know yet that you don’t want your words kept.`
          : `${kemi} doesn’t know yet that your words may be kept.`
      }
      why={`${line === 'lost' ? (navigator.onLine ? 'The line dropped.' : 'No internet.') : `${kemi} isn’t here right now.`} I tell them as soon as I can. Keep this open. Nobody hears or sees you any more.`}
    >
      <Button big onClick={stays}>
        Go back in
      </Button>
      <Button look="plain" big onClick={goes}>
        Leave anyway
      </Button>
    </GuestNotice>
  )
}

/* ---------- before ---------- */

function Join({
  code,
  kemi,
  from,
  join,
}: {
  code: string
  from: string | undefined
  kemi: string
  join: (name: string, language: string, talks: boolean, forget: boolean) => void
}) {
  const [name, setName] = useState<string>(),
    [asksName, setAsksName] = useState(false),
    [saysForget, setForget] = useState<boolean>(),
    saidForget = useSyncExternalStore(
      never,
      () => Boolean(keptOf(code)?.forget),
      () => false,
    ),
    forget = saysForget ?? saidForget,
    field = useRef<HTMLInputElement>(null),
    its = useLanguage(),
    [picked, setPicked] = useState<string>()
  const before = useSyncExternalStore(
      never,
      () => keptOf(code)?.name ?? '',
      () => '',
    ),
    now = name ?? before,
    language = picked ?? its,
    canHear = useCanHear()
  const go = (talks: boolean) => {
    if (!now.trim()) {
      setAsksName(true)
      return field.current?.focus()
    }
    join(now.trim(), language, talks, forget)
  }
  return (
    <main className="kakite-desk guest-page talk-door">
      <section className="guest-intro">
        <div className="inviter" aria-hidden>
          {from ? <Face name={from} /> : <img alt="" src="/icon.svg" />}
        </div>
        <div className="welcome">
          <GuestHeadline>
            <bdi>{kemi}</bdi> signs. <span>Just&nbsp;talk.</span>
          </GuestHeadline>
          <p>
            <bdi>{kemi}</bdi> sees somebody sign your words, and you hear <bdi>{kemi}</bdi>’s voice. Everyone in the
            talk hears you if you use your microphone. No app or account needed.
          </p>
          <form
            className="join"
            onSubmit={(sent) => {
              sent.preventDefault()
              go(true)
            }}
          >
            <input
              ref={field}
              value={now}
              maxLength={MOST_NAME}
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="go"
              aria-label="Your name"
              placeholder="Your name"
              aria-invalid={asksName && !now.trim()}
              onChange={(typed) => setName(typed.target.value)}
            />
            {asksName && !now.trim() && (
              <p className="says" role="alert">
                What’s your name? {kemi} sees it, and lets you in.
              </p>
            )}
            <div className="invite-actions">
              <button type="submit" className="primary">
                <Mic size={20} aria-hidden />
                Join with my microphone
              </button>
              <button type="button" onClick={() => go(false)}>
                I’ll type
              </button>
            </div>
          </form>
          <div className="guest-language">
            I speak <Speaks now={language} change={setPicked} />
            {canHear && <> · {makerHere()} hears you when you use the microphone.</>}
          </div>
        </div>
      </section>
      <Keeping kemi={kemi} forget={forget} change={setForget} />
    </main>
  )
}

const unconfirmed = 'I can’t confirm your choice until you reconnect. Earlier words may still be kept.'
const pending = 'Waiting for confirmation. Earlier words may still be kept.'
function Keeping({
  kemi,
  forget,
  change,
  offline,
  wishing,
}: {
  offline?: boolean
  wishing?: boolean | undefined
  kemi: string
  forget: boolean
  change: (forget: boolean) => void
}) {
  return (
    <GuestFoot>
      <span>
        {offline ? (
          unconfirmed
        ) : wishing ? (
          pending
        ) : forget ? (
          'Your words won’t be kept.'
        ) : (
          <>
            <bdi>{kemi}</bdi> can keep the words.
          </>
        )}{' '}
        <button type="button" onClick={() => change(!forget)}>
          {forget ? 'Keep them after all' : 'Don’t keep mine'}
        </button>
      </span>
    </GuestFoot>
  )
}
const BY_NAME = LANGUAGES.toSorted((a, b) => a.name.localeCompare(b.name))
/** The phone's own list: everybody knows how to use that one. */
const Speaks = ({ now, change }: { now: string; change: (to: string) => void }) => (
  <span className="speaks link">
    <b>{languageName(baseOf(now))}</b>
    <select aria-label="What I speak" value={baseOf(now)} onChange={(picked) => change(picked.target.value)}>
      {BY_NAME.map(({ language, name }) => (
        <option key={language} value={language}>
          {name}
        </option>
      ))}
    </select>
  </span>
)

/* ---------- after ---------- */

function Left({ again }: { again: (() => void) | undefined }) {
  return (
    <GuestNotice title="That’s it." why={`Nothing stays on your ${isPhone() ? 'phone' : 'computer'}.`}>
      {again && (
        <button type="button" onClick={again}>
          Go back in
        </button>
      )}
    </GuestNotice>
  )
}
/* ---------- while it lasts ---------- */

type Has = {
  visit: Visiting
  now: VisitNow
  kemi: string
  leave: () => void
  /** Their own words aren't kept, or are again. */ forgets: (is: boolean) => void
}
function There({ visit, kemi, leave, forgets }: Omit<Has, 'now'>) {
  const now = useSyncExternalStore(
      visit.listen,
      () => visit.now,
      () => visit.now,
    ),
    { line, you } = now
  if (line === 'elsewhere')
    return (
      <GuestNotice title="You opened it somewhere else.">
        <button type="button" onClick={visit.again}>
          Go on here
        </button>
      </GuestNotice>
    )
  if (line === 'full')
    return (
      <GuestNotice title="It’s full right now." why={`${kemi} is talking with others. Try again in a moment.`}>
        <button type="button" onClick={visit.again}>
          Try again
        </button>
      </GuestNotice>
    )
  if (you?.stands === 'in') return <Live visit={visit} now={now} kemi={kemi} leave={leave} forgets={forgets} />
  if (you?.stands === 'no')
    return (
      <GuestNotice title={`${kemi} can’t talk right now.`}>
        {you.mayAskAgain && (
          <button type="button" onClick={visit.asksAgain}>
            Ask again
          </button>
        )}
        <button type="button" onClick={leave}>
          Leave
        </button>
      </GuestNotice>
    )
  return <Waiting visit={visit} now={now} kemi={kemi} leave={leave} forgets={forgets} />
}

// Only “hello” from the bundled first-minute film. The remainder says
// “nice to meet you”, which would be odd between people who know each other.
const hello = { face: 2, clip: 'h7', segment: { rate: 0.35, until: 0.44 } }
const greeting = { repeats: 3, arrivesMs: 600, betweenMs: 1100 }

function Waiting({ visit, now, kemi, leave, forgets }: Has) {
  const { line, you, is, mine, noCamera } = now
  const [plays, repeat] = useState(0),
    [moving, play] = useState(false),
    [failed, fail] = useState(false)
  const isThere = you && you.host !== null,
    waiting = isThere && line === 'on'
  const camera = is.camera,
    asking = now.cameraPending
  useEffect(() => {
    if (
      !waiting ||
      document.documentElement.hasAttribute('data-still') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const begin = setTimeout(() => repeat(greeting.repeats), greeting.arrivesMs)
    return () => clearTimeout(begin)
  }, [waiting])
  useEffect(() => {
    if (!waiting || !plays || failed) return
    const begin = setTimeout(() => play(true), plays === greeting.repeats ? 0 : greeting.betweenMs)
    return () => clearTimeout(begin)
  }, [waiting, plays, failed])
  const replay = () => {
    fail(false)
    play(true)
    repeat(greeting.repeats)
  }
  const title = !you ? 'One moment.' : isThere ? kemi + '’s coming.' : kemi + ' isn’t here yet.'
  const why =
    line === 'lost'
      ? navigator.onLine
        ? 'The line dropped. Trying again.'
        : 'No internet. Trying again.'
      : !you
        ? ''
        : isThere
          ? 'I’ve told ' + kemi + ' you’re here.'
          : you.isTold
            ? 'I’ve told ' + kemi + '. Keep this open.'
            : 'Keep this open. You’re in as soon as they let you in.'
  return (
    <main className="kakite-desk guest-page talk-door">
      <section className="guest-intro">
        <div className="teach-hello">
          {waiting && !failed ? (
            <LocalFilm
              {...hello}
              play={moving}
              ended={() => {
                play(false)
                repeat((n) => Math.max(0, n - 1))
              }}
              failed={() => {
                play(false)
                repeat(0)
                fail(true)
              }}
            />
          ) : (
            <span className="waiting-name">
              <Face name={kemi} />
            </span>
          )}
          {mine && camera && (
            <div className="before-me" aria-label="Your camera">
              <Film stream={mine} isOn isMirror />
            </div>
          )}
        </div>
        <div className="welcome">
          <div role="status">
            <GuestHeadline>{title}</GuestHeadline>
            {why && <p>{why}</p>}
          </div>
          {now.why && is.mic === 'types' && <p>{now.why.says} You can type.</p>}
          {waiting &&
            (failed ? <p role="status">The sign for hello didn’t play.</p> : <b>This is how you say hello.</b>)}
          <div className="invite-actions">
            {waiting && (
              <button type="button" disabled={moving} onClick={replay}>
                <RotateCcw size={19} aria-hidden />
                {failed ? 'Play hello' : 'Once more'}
              </button>
            )}
            {(waiting || camera || asking) && (
              <button
                type="button"
                className={camera ? '' : 'primary'}
                onClick={() => visit.camera(!camera && !asking)}
              >
                {asking ? 'Cancel camera' : camera ? 'Turn my camera off' : 'Turn my camera on'}
              </button>
            )}
          </div>
          {noCamera ? (
            <p role="status">{noCamera.says}</p>
          ) : (
            (waiting || camera || asking) && (
              <p className="guest-language" role="status">
                {asking
                  ? 'Waiting for camera permission.'
                  : camera
                    ? 'Everyone in the talk will see you when you join.'
                    : 'Your camera is off. If you turn it on, everyone in the talk can see you once you join.'}
              </p>
            )
          )}
          <button type="button" className="stop-waiting" onClick={leave}>
            Stop waiting
          </button>
        </div>
      </section>
      <Keeping kemi={kemi} forget={is.forget} change={forgets} wishing={now.isWishing} />
    </main>
  )
}

function Live({ visit, now, kemi, leave, forgets }: Has) {
  const { is, you, unsent, turn, streams, mine } = now,
    [isOpen, setIsOpen] = useState(false),
    log = useRef<HTMLDivElement>(null)
  const isTyping = is.mic !== 'on' || now.hears === 'none',
    others = you!.others,
    host = streams.get('host')
  useLayoutEffect(() => {
    const it = log.current
    if (it) it.scrollTop = it.scrollHeight
  })
  const offline = now.line !== 'on' || you?.host === null
  const isSeen = Boolean(host && turn.camera && !offline)
  const lines = now.lines.filter((one) => !(one.isDraft && unsent.some(({ id }) => one.id.endsWith(id))))
  const status = whatNow(now, kemi)
  const says = lines.findLast(({ by }) => by === 'host')?.id
  return (
    <div className="kakite-desk guest-page guest-talk">
      <main className="visit">
        <div className="stage" data-seen={isSeen ? '' : undefined}>
          {host && <Film stream={host} isOn={isSeen} isTurned={turn.isTurned} />}
          {!isSeen && (
            <div className="camera-away">
              <Face name={kemi} />
              <p>
                {now.line !== 'on'
                  ? kemi
                  : you!.host === null
                    ? `${kemi}’s line dropped. Wait a moment.`
                    : turn.isAway
                      ? `${kemi} is looking at something else.`
                      : `${kemi} can read you.`}
              </p>
            </div>
          )}
          {(mine || others.length > 0) && (
            <ul className="small-ones">
              {others.map(({ id, name, isThere }) => (
                <Other key={id} name={name} isThere={isThere} stream={streams.get(id)} hears={!now.isHere} />
              ))}
              {mine && (
                <li>
                  <Film stream={mine} isOn isMirror />
                  <button type="button" className="camera-off" onClick={() => visit.camera(false)}>
                    Camera off
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
        <section>
          <div className="visit-words" ref={log} role="log" aria-label="What was said">
            {!lines.length && !unsent.length && (
              <h1>
                {offline
                  ? `Waiting for ${kemi}.`
                  : isTyping
                    ? is.mic === 'types' && !now.why
                      ? 'Type it. ' + kemi + ' sees it signed.'
                      : 'I can’t hear you. Type it here.'
                    : 'Just talk.'}
              </h1>
            )}
            <ol>
              {lines.map((one, i) => (
                <Line
                  key={one.id}
                  line={one}
                  kemi={kemi}
                  isMine={one.by === you!.id}
                  goesOn={lines[i - 1]?.by === one.by && !one.waits}
                  isLast={i === lines.length - 1 && !unsent.length}
                  isNewest={one.id === says}
                />
              ))}
              {unsent.map(({ id, words }) => (
                <li key={id} className="unsent">
                  <small>Waiting for {kemi}</small>
                  <p dir="auto">{words}</p>
                </li>
              ))}
            </ol>
          </div>
          <Trouble visit={visit} now={now} kemi={kemi} />
          {now.noCamera && (
            <p className="camera-feedback" role="status">
              {now.noCamera.says}
            </p>
          )}
          {now.cameraPending && (
            <p className="camera-feedback" role="status">
              Waiting for camera permission.{' '}
              <button type="button" onClick={() => visit.camera(false)}>
                Cancel camera
              </button>
            </p>
          )}
          <Types visit={visit} kemi={kemi} visible={isTyping} />
          <footer>
            {status && (
              <p className="hears" role="status">
                {is.mic === 'on' && (!now.rests || now.heardBy.length > 0) && <Bars visit={visit} />}
                <span>{status}</span>
              </p>
            )}
            {is.mic !== 'types' && (
              <button
                type="button"
                className="btn plain round"
                aria-pressed={is.mic === 'off'}
                aria-label={is.mic === 'off' ? 'Switch the microphone on' : 'Switch the microphone off'}
                onClick={() => visit.mutes(is.mic === 'on')}
              >
                {is.mic === 'off' ? <MicOff size={21} aria-hidden /> : <Mic size={21} aria-hidden />}
              </button>
            )}
            {is.mic === 'types' ? (
              <Button look="plain" onClick={visit.talks}>
                <Mic size={19} aria-hidden />
                Use my microphone
              </Button>
            ) : (
              !isTyping && (
                <Button look="plain" onClick={visit.types}>
                  Type instead
                </Button>
              )
            )}
            <button type="button" className="btn plain round" aria-label="More" onClick={() => setIsOpen(true)}>
              <Ellipsis size={21} aria-hidden />
            </button>
            <Button look="plain" onClick={leave}>
              Leave
            </Button>
          </footer>
        </section>
      </main>
      <Keeping kemi={kemi} forget={is.forget} change={forgets} wishing={now.isWishing} offline={offline} />
      <Task title="This talk" open={isOpen} close={() => setIsOpen(false)}>
        <SwitchSetting
          name="Show me"
          why={now.noCamera ? now.noCamera.says : 'Everybody in this talk sees your face, also who comes in later.'}
          on={is.camera}
          change={visit.camera}
        />
        <SwitchSetting
          name="I sign too"
          why="Your camera goes on, and everybody in this talk sees your hands."
          on={is.signs}
          change={visit.signs}
        />
        <SwitchSetting
          name={`I’m in the same room as ${kemi}`}
          why="Then the voice comes out there, and not from your phone."
          on={Boolean(you && now.isHere)}
          change={visit.isHere}
        />
        <SwitchSetting
          name="Don’t keep mine"
          why={offline ? unconfirmed : now.isWishing ? pending : 'Each of your sentences goes when the next one comes.'}
          on={is.forget}
          change={forgets}
        />
        <p className="tip">
          I speak <Speaks now={is.language} change={visit.speaks} />
        </p>
        {is.mic === 'types' ? (
          <div className="end">
            <Button
              onClick={() => {
                visit.talks()
                setIsOpen(false)
              }}
            >
              Use my microphone
            </Button>
          </div>
        ) : (
          <div className="end">
            <Button
              look="plain"
              onClick={() => {
                visit.types()
                setIsOpen(false)
              }}
            >
              I’d rather type
            </Button>
          </div>
        )}
      </Task>
    </div>
  )
}

/** Whoever else is in it, and hears them straight. */
const whoHears = ([one, ...others]: readonly string[]) =>
  one === undefined ? undefined : others.length ? 'The others still hear you' : `${one} still hears you`
const whatNow = ({ is, turn, you, line, hears, rests, heardBy }: VisitNow, kemi: string) => {
  if (rests) return whoHears(heardBy) ?? 'Not listening'
  if (line !== 'on' || you?.host === null) return ''
  if (turn.turn === 'you') return `${kemi} is signing`
  if (turn.turn === 'saying') return `${kemi} says this`
  if (turn.turn === 'signing') return `${kemi} sees it signed`
  return is.mic === 'on' && hears !== 'none' ? 'We hear you' : is.mic === 'off' ? 'Microphone off' : ''
}

/** What may have got lost on its way into their language. Then both stand there. */
const MISSING = { not: 'A “not” may be missing in this one.', number: 'A number may be wrong in this one.' } as const
const Line = ({
  line: { words, theirs, name, isDraft, waits, lost },
  kemi,
  isMine,
  goesOn,
  isLast,
  isNewest,
}: {
  line: Shown
  kemi: string
  isMine: boolean
  /** The one above it is by the same person. */ goesOn: boolean
  isLast: boolean
  isNewest: boolean
}) => (
  <li
    data-last={isLast || isNewest ? '' : undefined}
    data-draft={isDraft ? '' : undefined}
    className={name ? undefined : 'kemi'}
  >
    <small className={goesOn ? 'sr' : undefined}>
      {isMine ? 'You' : (name ?? kemi)}
      {waits ? ', in a moment' : ''}
    </small>
    <p dir="auto">{theirs ?? words}</p>
    {lost && (
      <small>
        {MISSING[lost]}
        {theirs && ` ${kemi} said: “${words}”`}
      </small>
    )}
  </li>
)

/** Somebody else who's in it. Their sound comes with or without a picture. */
function Other({
  name,
  isThere,
  stream,
  hears,
}: {
  name: string
  isThere: boolean
  stream: MediaStream | undefined
  hears: boolean
}) {
  const [isSeen, setIsSeen] = useState(false)
  return (
    <li data-gone={isThere ? undefined : ''}>
      {stream && <Film stream={stream} isOn={isSeen} hears={hears} seen={setIsSeen} />}
      {!(stream && isSeen) && <i aria-hidden>{[...name][0]?.toUpperCase()}</i>}
      <small>{name}</small>
    </li>
  )
}
function Film({
  stream,
  isOn,
  isTurned = false,
  isMirror = false,
  hears = false,
  seen,
}: {
  stream: MediaStream
  isOn: boolean
  /** It came the wrong way round. */ isTurned?: boolean
  isMirror?: boolean
  hears?: boolean
  /** A picture comes, or none any more. */ seen?: (is: boolean) => void
}) {
  const film = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (film.current) film.current.muted = !hears
  }, [hears])
  useEffect(() => {
    const it = film.current
    if (!it) return
    it.srcObject = stream
    void it.play().catch(() => {})
    return () => {
      it.srcObject = null
    }
  }, [stream])
  useEffect(() => {
    const [track] = stream.getVideoTracks()
    if (!seen || !track) return
    const look = () => seen(!track.muted)
    look()
    for (const what of ['mute', 'unmute'] as const) track.addEventListener(what, look)
    return () => {
      for (const what of ['mute', 'unmute'] as const) track.removeEventListener(what, look)
    }
  }, [stream, seen])
  return (
    <video ref={film} autoPlay playsInline muted hidden={!isOn} data-turned={isTurned !== isMirror ? '' : undefined} />
  )
}

const BARS = [0.5, 0.8, 1, 0.8, 0.5],
  LOOKS_EVERY_MS = 80
function Bars({ visit }: { visit: Visiting }) {
  const bars = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const beat = setInterval(
      () => bars.current?.style.setProperty('--loud', (visit.level() ?? 0).toFixed(2)),
      LOOKS_EVERY_MS,
    )
    return () => clearInterval(beat)
  }, [visit])
  return (
    <span className="talk-loud" ref={bars} aria-hidden>
      {BARS.map((is, i) => (
        <i key={i} style={{ '--is': is } as CSSProperties} />
      ))}
    </span>
  )
}

function Types({ visit, kemi, visible }: { visit: Visiting; kemi: string; visible: boolean }) {
  const [words, setWords] = useState('')
  return (
    <form
      hidden={!visible}
      className="field types"
      onSubmit={(sent) => {
        sent.preventDefault()
        if (!words.trim()) return
        visit.type(words)
        setWords('')
      }}
    >
      <input
        maxLength={LINK.mostTyped}
        aria-label={`Type to ${kemi}`}
        placeholder={`Type to ${kemi}`}
        value={words}
        autoComplete="off"
        enterKeyHint="send"
        onChange={(typed) => setWords(typed.target.value)}
      />
      <Button type="submit" disabled={!words.trim()}>
        Send
      </Button>
    </form>
  )
}

/** One thing at a time, and what to do about it. */
function Trouble({
  visit,
  now: { line, you, why, wantsPress, is, hears, isUnheard, isWishing, rests, heardBy },
  kemi,
}: Pick<Has, 'visit' | 'now' | 'kemi'>) {
  const [showsWhy, setShowsWhy] = useState(false),
    it = what()
  if (!it) return null
  return (
    <p className="trouble" role="status">
      <span>{it.says}</span>
      {it.act}
    </p>
  )

  function what(): { says: ReactNode; act?: ReactNode } | undefined {
    if (line === 'lost' || you?.host === null) {
      const first =
        line !== 'lost'
          ? ''
          : navigator.onLine
            ? 'The line dropped. I’m trying again.'
            : 'No internet. I’m trying again.'
      // What they've just said is still written down, and then it stops. They have to know which of the two it is.
      const then = isWishing
        ? `${kemi} doesn’t know yet ${is.forget ? 'that you don’t want your words kept' : 'that your words may be kept'}.`
        : is.mic !== 'on' || hears === 'none'
          ? ''
          : rests
            ? heardBy.length
              ? `I write it down again when ${kemi} can read you.`
              : `I listen again when ${kemi} can read you.`
            : `What you’re saying now, ${kemi} still gets.`
      return first || then ? { says: `${first} ${then}`.trim() } : undefined
    }
    if (wantsPress)
      return { says: `${kemi} said something.`, act: <Button onClick={visit.wake}>Let me hear it</Button> }
    if (why?.code === 'mic-off')
      return {
        says: showsWhy
          ? 'Press the sign beside the address, at the top, and switch the microphone on.'
          : 'Your browser won’t let me hear you.',
        act: showsWhy ? (
          <Button onClick={visit.talks}>Try again</Button>
        ) : (
          <button type="button" className="link" onClick={() => setShowsWhy(true)}>
            Show me why
          </button>
        ),
      }
    if (why && why.code !== 'cant-hear')
      return {
        says: why.says,
        ...(why.again &&
          why.code !== 'hears-nothing' && {
            act: (
              <Button look="plain" onClick={visit.talks}>
                Try again
              </Button>
            ),
          }),
      }
    if (is.mic === 'on' && hears === 'none')
      return {
        says: (
          <>
            <Hand size={18} aria-hidden /> This browser can’t write down what you say, so type it. It works in Chrome,
            Edge and Safari.
          </>
        ),
      }
    if (is.mic === 'on' && isUnheard)
      return { says: `${kemi} reads you. The others can’t hear you, and see your words.` }
    return undefined
  }
}
