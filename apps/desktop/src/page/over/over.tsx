import { isOpen, type Job } from '@kakite/core/jobs'
import { whatChanged } from '@kakite/core/changed'
import { baseOf, languageName } from '@kakite/core/languages'
import { whereIs } from '@kakite/core/places'
import { Beside } from '@kakite/ui/frame/beside'
import { useAudience } from '@kakite/ui/audience'
import { EnterContext } from '@kakite/ui/frame/enter'
import { waitsForYes } from '@kakite/ui/frame/job'
import { Hears } from '@kakite/ui/frame/hears'
import { shortly } from '@kakite/ui/short-name'
import { NoteContext, type Said } from '@kakite/ui/frame/note'
import { useSaysWhoThatWas, useTellsLine } from '@kakite/ui/frame/remembered'
import { Rings } from '@kakite/ui/frame/timers'
import { MovingContext } from '@kakite/ui/frame/where'
import { useDoesHere } from '@kakite/ui/jobs'
import { Opened } from '@kakite/ui/places/home'
import { ShapeContext } from '@kakite/ui/shape'
import { useThings } from '@kakite/ui/things'
import { useKeepUpToDate } from '@kakite/ui/live'
import { useKeepPhone } from '@kakite/ui/phone'
import { SignIt, SignsContext, SignsItself, TheSigner } from '@kakite/ui/frame/signer'
import { Signing } from '@kakite/ui/frame/signing'
import { Copy } from '@kakite/ui/parts/copy'
import { hasFirst } from '@kakite/ui/making'
import { Copy as Copied, Eye, Hand, LockKeyhole, Pencil, X } from 'lucide-react'
import { Fragment, useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Asks, Selected } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { AfterCall, CallSigner, InCall, useAfterCall } from './call.tsx'
import { ExampleLine, useAppOffer } from './app-offer.tsx'
import { Lid } from './lid.tsx'
import { OneLine, PRESS_IT_MS, Type, usePasses, WAITS_MS } from './line.tsx'
import type { Answer, Line, Now } from './now.ts'
import { InPlay } from './play.tsx'
import { useCall } from './use-call.ts'
import { useOver } from './use-over.ts'
import { usePlays } from './use-plays.ts'

/** They've seen that it's at it. It goes on beside the resting shape, out of their way. */
const GOES_ON_MS = 7_000
const beside = (is: boolean) => void mac.ask('beside', is)

export function Over() {
  const tellsRef = useRef<(said: Said) => void>(undefined)
  return (
    <NoteContext
      value={(said) => {
        if (said) tellsRef.current?.(said)
      }}
    >
      <Hangs tellsRef={tellsRef} />
    </NoteContext>
  )
}

function Hangs({ tellsRef }: { tellsRef: RefObject<((said: Said) => void) | undefined> }) {
  const {
    controls,
    point,
    place: toOpen,
    now,
    top,
    setTop,
    desk,
    camera,
    stayOpen,
    closeCamera,
    about,
    notAbout,
    onGlass,
    drawRound,
    clearGlass,
    away,
    next,
    putWaiting,
    take,
    back,
    mineBack,
    answerInstead,
    type,
    hang,
    inFront,
    toFront,
    theJob,
    begun,
    line,
    open,
    signs,
    means,
    sendMine,
    stay,
    setEditingLink,
    reviewLink,
  } = useOver()
  const { jobOf, cards } = useThings(),
    job = jobOf(theJob),
    [hint, setHint] = useState<string>(),
    isAway = now.is === 'away'
  // What the shared parts say at the bottom of a window is a line in here.
  useEffect(() => {
    tellsRef.current = ({ words, act, undo }) => {
      const more = act ?? (undo && { says: 'Undo', does: undo })
      line(
        words,
        more
          ? {
              acts: [
                {
                  says: more.says,
                  does: () => {
                    more.does()
                    next()
                  },
                },
              ],
              stays: 'long',
            }
          : {},
      )
    }
  })
  /** What waits for their yes hangs right here. Every other page is in Kakite's own window. */
  const go = (path: string) => {
    const {
      place,
      inside: [id, only],
    } = whereIs(path) ?? { place: 'home', inside: [] }
    if (place === 'home' && cards.some((card) => card.id === id))
      hang(
        <div className="reply hangs">
          <button type="button" className="away" aria-label="Close" onClick={() => away()}>
            <X size={19} aria-hidden />
          </button>
          <Opened key={path} id={id!} isAlone={only !== undefined} />
        </div>,
      )
    else open(path)
  }
  const { quiet } = useAudience()
  const usual = onGlass === 'pen' ? 'Draw round it' : undefined
  const drawn = onGlass === 'drawing' ? clearGlass : undefined
  // Under an answer about it, it's clear already.
  const last = now.is === 'signing' || now.is === 'typing' ? now.under : undefined,
    isClear = last?.is === 'answer' && last.of === about?.words
  const what =
    onGlass === 'round' ? (
      <About drop={clearGlass}>About what you drew round</About>
    ) : (
      about &&
      !isClear &&
      (quiet ? <About drop={notAbout}>About your selection</About> : <AboutWords {...about} drop={notAbout} />)
    )
  useKeepUpToDate()
  useDoesHere()
  // Only where something of ours hangs already: it never comes up by itself for this. Otherwise it's said in the window, or the next time.
  useSaysWhoThatWas(
    useTellsLine(),
    now.is === 'says' || now.is === 'line' || (now.is === 'signing' && now.stays && now.under !== undefined),
  )
  // In a call other people may be looking at this screen too, so nothing comes up on it by itself.
  const isSigned = Boolean(signs.shown),
    call = useCall({ setTop, isSigned, busy: !isAway || Boolean(camera) }),
    [callStands, setCallStands] = useState(false),
    isInCall = Boolean(call.now && !call.now.isOver)
  const isAfter = Boolean(useAfterCall()) && !quiet && !call.isShown,
    play = usePlays({
      isFree: isAway && !call.isShown && !isAfter && !isSigned,
      isInCall,
      isSigned,
      isSigning: Boolean(camera),
    })
  const stands = isSigned ? 'mine' : callStands ? 'call' : undefined,
    stood = useRef<typeof stands>(undefined),
    stand = useEffectEvent((is: typeof stands) => {
      if (is === stood.current) return
      stood.current = is
      void mac.ask('stand', Boolean(is), is === 'call').then(setTop)
    })
  useEffect(() => stand(stands), [stands])
  const isPlay = play.isShown && (!quiet || !play.now || play.now.requested) && !call.isShown && !isAfter,
    calls = isAway && (call.isShown || isAfter || isPlay),
    [isInKakite, setIsInKakite] = useState(false)
  useEffect(() => mac.hear('inKakite', setIsInKakite), [])
  useEffect(
    () =>
      void mac.ask('calling', calls).then((at) => {
        if (at) setTop(at)
      }),
    [calls, setTop],
  )
  // A timer that ended, or a sound at home: either of them has the whole screen.
  const [rings, setRings] = useState(false),
    [isHeard, setIsHeard] = useState(false),
    isLit = rings || isHeard
  useEffect(() => void mac.ask('ring', isLit && !quiet), [isLit, quiet])
  const sharing = Boolean(signs.shown?.link?.address)
  const offer = useAppOffer({
    busy: !isAway || Boolean(camera) || isSigned || calls || isInCall || sharing || isLit || Boolean(onGlass),
    quiet,
  })
  const suspendDesk = useEffectEvent(closeCamera)
  useEffect(() => {
    if (camera && (sharing || call.now?.talk)) suspendDesk()
  }, [camera, sharing, call.now?.talk])
  const pauseCall = useEffectEvent(() => {
    if (call.now?.talk) call.stop('stopped')
  })
  useEffect(
    () =>
      mac.hear('power', (paused) => {
        if (paused) pauseCall()
      }),
    [],
  )
  const under = now.is === 'signing' ? now.under : undefined
  // Keep the same card mounted through hands-up, typing and folding the camera.
  // Moving it to another branch would discard the review and its undo clock.
  const hanging = now.is === 'says' ? now : last?.is === 'says' ? last : undefined
  const signer = <TheSigner signs={signs} send={sendMine} change={stay} review={reviewLink} keyboard={setEditingLink} />
  return (
    <MovingContext value={{ path: '/home', go }}>
      <ShapeContext
        value={{
          inFront,
          hint: setHint,
          say: hang,
          ask: () => {},
          sign: () => {},
          keep: (words, how = {}) => take(words, how),
          inView: () => () => {},
          talks: () => {},
        }}
      >
        <SignsContext
          value={{ signTo: signs.signTo, close: signs.close, own: signs.own, means, isSigning: signs.isSigning }}
        >
          <EnterContext value={() => open('/you/account')}>
            <Lid
              top={top}
              setTop={setTop}
              isAway={isAway && !calls && !sharing && !offer}
              camera={camera}
              stay={stayOpen}
              close={closeCamera}
            >
              {offer}
              {sharing ? (
                signer
              ) : (
                <>
                  {calls &&
                    (isAfter ? (
                      <AfterCall open={open} />
                    ) : isPlay ? (
                      <InPlay play={play} open={open} />
                    ) : (
                      <InCall call={call} waits={cards.length} isInKakite={isInKakite} open={open} />
                    ))}
                  {desk && !call.now?.talk && (
                    <div
                      className="signs mac-camera"
                      onPointerEnter={() => point(true)}
                      onPointerLeave={() => point(false)}
                    >
                      <Phone />
                      <Signing
                        resizable
                        desk={desk}
                        says={
                          usual ??
                          hint ??
                          (camera?.example && !quiet ? <ExampleLine app={camera.example} /> : undefined) ??
                          (under?.is === 'says' ? under.asks : undefined)
                        }
                        got={(words, signed) => void take(words, { signed })}
                        close={closeCamera}
                        type={() => type(under)}
                      />
                      {controls}
                      {!onGlass && (
                        <button
                          type="button"
                          className="over round"
                          aria-label="Draw round something"
                          onClick={drawRound}
                        >
                          <Pencil size={20} aria-hidden />
                        </button>
                      )}
                    </div>
                  )}
                  {under && under.is !== 'says' && <Under {...under} wipe={drawn} />}
                  {hanging && (
                    <Hung
                      what={
                        <>
                          {hanging.what}
                          {hanging.more}
                        </>
                      }
                      job={job}
                      away={away}
                      active={now.is !== 'says'}
                    >
                      {now.is === 'says' && (
                        <div className="to-type">
                          <button type="button" onClick={() => type(now)}>
                            {job?.stands === 'asking' ? 'Type an answer' : 'Type something about it'}
                          </button>
                        </div>
                      )}
                    </Hung>
                  )}
                  {now.is === 'signing' && what}
                  {now.is === 'answer' && (
                    <>
                      <Answered {...now} wipe={drawn} away={away} leaves={() => away(true)} />
                      <div className="to-type">
                        <button type="button" onClick={() => type(now)}>
                          Ask me more
                        </button>
                      </div>
                    </>
                  )}
                  {now.is === 'changes' && (
                    <Changes
                      old={now.made.old ?? ''}
                      words={now.made.note.words}
                      keep={next}
                      undo={() => mineBack(now.made, now.asked)}
                      answer={now.about && (() => answerInstead(now.made, now.asked, now.about!))}
                      before={hasFirst(now.made.note) ? () => void back(now.made.note) : undefined}
                    />
                  )}
                  {now.is === 'writing' && (
                    <p className="strip" role="status">
                      <span className="spinner" aria-hidden />
                      <span className="line lit">{quiet ? 'Writing' : now.words}</span>
                      {now.looksAt && (
                        <span className="looks">
                          <Eye size={18} aria-hidden />
                          Looking at {now.looksAt}
                        </span>
                      )}
                    </p>
                  )}
                  {now.is === 'line' && <OneLine key={now.says} {...now} />}
                  {now.is === 'waits' &&
                    (desk && now.copied && now.why === 'nowhere' ? (
                      <div className="mac-copied" role="status">
                        {!quiet && <p dir="auto">{now.words}</p>}
                        <span>
                          <Copied size={17} aria-hidden />
                          Copied
                        </span>
                      </div>
                    ) : (
                      <Waits
                        key={quiet ? now.words : undefined}
                        copied={now.copied}
                        words={now.words}
                        why={now.why}
                        put={now.why === 'tooLong' || now.why === 'nowhere' ? undefined : () => putWaiting()}
                        toOpen={toOpen}
                        away={() => away()}
                      />
                    ))}
                  {now.is === 'letMe' && <LetMe {...now.asks} isToSee={Boolean(now.goOn)} away={() => away()} />}
                  {now.is === 'typing' && (
                    <>
                      {now.under && now.under.is !== 'says' && <Under {...now.under} wipe={drawn} />}
                      <Type
                        says={now.under?.is === 'answer' ? 'Ask me more' : undefined}
                        begins={toFront.holdOn}
                        take={(words) => void take(words, { typed: true })}
                      />
                      {what}
                    </>
                  )}
                </>
              )}
            </Lid>
            <Beside
              inFront={isAway ? undefined : job?.id}
              isListed={!isAway || isInCall}
              of={begun}
              passes={PRESS_IT_MS}
              shows={beside}
              look={toFront.showJob}
            />
            <Rings shows={setRings} />
            <Hears shows={setIsHeard} isSeen={isInCall} isLoud={isInCall || Boolean(play.now)} />
            {call.now?.talk && (
              <CallSigner
                key={call.now.call.id}
                talkNow={call.talkNow}
                beside={() => mac.ask('besideCall')}
                close={() => call.stop('stopped')}
                isHidden={isSigned}
                stands={setCallStands}
              />
            )}
            {play.now && !isInCall && (!quiet || play.now.requested) && (
              <PlaySigner key={play.now.app.id} play={play} isHidden={isSigned} stands={setCallStands} />
            )}
            {!sharing && signer}
          </EnterContext>
        </SignsContext>
      </ShapeContext>
    </MovingContext>
  )
}

function PlaySigner({
  play,
  ...how
}: {
  play: ReturnType<typeof usePlays>
  isHidden: boolean
  stands: (is: boolean) => void
}) {
  const { now, talkNow, notThis } = play
  return (
    now && (
      <CallSigner
        isPlayed
        talkNow={talkNow}
        isRead={now.isRead}
        beside={() => mac.ask('besidePlay', now.app.id)}
        close={notThis}
        {...how}
      />
    )
  )
}

/** A job, or a card. How long it hangs there depends on what it needs of them. */
function Hung({
  what,
  job,
  away,
  children,
  active,
}: {
  active: boolean
  children: ReactNode
  what: ReactNode
  job: Job | undefined
  away: () => void
}) {
  const needsThem = !job || job.stands === 'asking' || job.stands === 'waits' || waitsForYes(job),
    hold = usePasses(active ? undefined : needsThem ? WAITS_MS : isOpen(job) ? GOES_ON_MS : PRESS_IT_MS, away)
  return (
    <div role="status" {...hold}>
      {what}
      {children}
    </div>
  )
}

/** The way to a phone that's this computer's camera is only open while it's needed. */
function Phone() {
  useKeepPhone()
  return null
}

/** The last thing, over the camera or the line to type in. It doesn't go by itself then: that would take what's under it along. */
const Under = (it: (Answer | Line) & { wipe: (() => void) | undefined }) =>
  it.is === 'answer' ? <Answered {...it} /> : <OneLine {...it} isStill />

type Why = Extract<Now, { is: 'waits' }>['why']
const WHERE_TO: Record<Why, string> = {
  nowhere: 'Click a box, and it goes in.',
  elsewhere: 'You’re somewhere else now.',
  changed: 'Select the old words, and I put these there.',
  readOnly: 'Those can only be read. Here’s mine.',
  tooLong: 'That’s too much for one go. This is the first part.',
  link: 'The link in it would go.',
  orders: 'Something there gave me orders. Is this what you meant?',
}

function Waits({
  copied,
  words,
  why,
  put,
  toOpen,
  away,
}: {
  copied: boolean | undefined
  words: string
  why: Why
  put: (() => void) | undefined
  /** There's no box for it yet. */ toOpen: { isReply: boolean; open: () => void } | undefined
  away: () => void
}) {
  const hold = usePasses(WAITS_MS, away)
  const { quiet } = useAudience(),
    [show, setShow] = useState(false)
  if (quiet && !show)
    return (
      <div className="card" role="status" {...hold}>
        <p className="fine">
          {copied && 'Copied. '}
          {WHERE_TO[why]}
        </p>
        <div className="gap">
          <button type="button" className="dark white" onClick={() => setShow(true)}>
            Show words
          </button>
          <button type="button" className="shuts" aria-label="Close" onClick={away}>
            <X size={19} aria-hidden />
          </button>
        </div>
      </div>
    )
  return (
    <div className="card" role="status" {...hold}>
      <p className="fine">
        {copied && 'Copied. '}
        {WHERE_TO[why]}
      </p>
      <p className="mine" dir="auto">
        {words}
      </p>
      <div className="gap">
        {put && (
          <button type="button" className="dark white" onClick={put}>
            {why === 'link' ? 'Change it anyway' : 'Put it here'}
          </button>
        )}
        {toOpen && (
          <button type="button" className="dark" onClick={toOpen.open}>
            {toOpen.isReply ? 'Open the reply' : 'Find a place'}
          </button>
        )}
        <Copy className={put ? 'dark' : 'dark white'} words={words} />
        <button type="button" className="shuts" aria-label="Close" onClick={away}>
          <X size={19} aria-hidden />
        </button>
      </div>
    </div>
  )
}

/** So they can see what "this" is. */
const AboutWords = ({ words, isCut, drop }: Selected & { drop: () => void }) => (
  <About drop={drop}>
    {isCut ? 'About the first part of' : 'About'} “{shortly(words)}”
  </About>
)
function About({ children, drop }: { children: ReactNode; drop: () => void }) {
  return (
    <p className="about">
      <span className="line" dir="auto">
        {children}
      </span>
      <button type="button" className="shuts" aria-label="It isn’t about this" onClick={drop}>
        <X size={17} aria-hidden />
      </button>
    </p>
  )
}

/** What they asked about something. It stays while they read it, and they can go on asking. */
function Answered({
  asked,
  made,
  of,
  acts = [],
  wipe,
  away,
  leaves,
}: Answer & {
  /** There's something of mine on their screen. */ wipe: (() => void) | undefined
  away?: () => void
  leaves?: () => void
}) {
  const { words = '', language, english, tried, is } = made.written ?? {},
    hold = usePasses(WAITS_MS, leaves ?? (() => {}))
  return (
    <div className="card" role="status" {...hold}>
      <p className="fine">{asked}</p>
      <p className="answer" dir="auto">
        {words}
      </p>
      <SignsItself id={made.note.id} words={words} asks={is === 'which'} />
      {is === 'answer' && (of || made.sees) && (
        <p className="fine">{made.sees ? 'I only looked at your screen.' : 'I only read what you selected.'}</p>
      )}
      {english && language && (
        <p className="fine">
          In {languageName(baseOf(language))}. In English: {english}
        </p>
      )}
      {tried && (
        <p className="fine">
          <LockKeyhole size={17} aria-hidden /> Something there gave me orders. I only listen to you.
        </p>
      )}
      <div className="gap">
        {is !== 'which' && (
          <>
            <Copy className="dark" words={words} />
            <SignIt words={words} />
          </>
        )}
        {acts.map(({ says, does }, i) => (
          <button key={i} type="button" className={is === 'which' ? 'dark white' : 'dark'} onClick={does}>
            {says}
          </button>
        ))}
        {wipe && is !== 'which' && (
          <button type="button" className="dark" onClick={wipe}>
            Take it away
          </button>
        )}
        {away && (
          <button type="button" className="shuts" aria-label="Close" onClick={away}>
            <X size={19} aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}

const CROSSED = { same: 'span', gone: 's', new: 'ins' } as const
function Changes({
  old,
  words,
  keep,
  undo,
  answer,
  before,
}: {
  old: string
  words: string
  keep: () => void
  undo: () => void
  /** It was about something they selected, so they may only have asked. */ answer: (() => void) | undefined
  /** It was changed more than once, so theirs isn't the crossed-out one. */ before?: (() => void) | undefined
}) {
  const hold = usePasses(WAITS_MS, keep)
  return (
    <div className="card" role="status" {...hold}>
      <p className="changes" dir="auto">
        {whatChanged(old, words).map(({ words: part, is }, i) => {
          const Part = CROSSED[is],
            end = part.trimEnd()
          return (
            <Fragment key={i}>
              <Part>{end}</Part>
              {part.slice(end.length)}
            </Fragment>
          )
        })}
      </p>
      <div className="gap">
        <button type="button" className="dark white" onClick={keep}>
          Keep it
        </button>
        {before && (
          <button type="button" className="dark" onClick={before}>
            The one before
          </button>
        )}
        <button type="button" className="dark" onClick={undo}>
          Put mine back
        </button>
        {answer && (
          <button type="button" className="dark" onClick={answer}>
            Answer instead
          </button>
        )}
      </div>
    </div>
  )
}

/** Over the Mac's own list. It goes on by itself when Kakite is switched on there. */
function LetMe({ list, how, isToSee, away }: Asks & { isToSee: boolean; away: () => void }) {
  return (
    <div className="card help">
      <h2>
        {how === 'drag'
          ? 'Drag me into the list'
          : isToSee
            ? 'Let me see what’s in front of you'
            : 'Let me put your words in the box'}
      </h2>
      {how === 'drag' ? (
        <>
          <button
            type="button"
            className="me"
            draggable
            aria-label={`Kakite. Drag it into “${list}”`}
            onDragStart={(drag) => {
              drag.preventDefault()
              mac.drag()
            }}
          >
            <Hand size={34} strokeWidth={2} aria-hidden />
          </button>
          <p className="fine">Already there? Switch me on.</p>
        </>
      ) : (
        <ol>
          {['Press +', 'Pick Kakite', 'Choose At Any Time'].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <div className="gap">
        <button type="button" className="dark" onClick={away}>
          Later
        </button>
      </div>
    </div>
  )
}
