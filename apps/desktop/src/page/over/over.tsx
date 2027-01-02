import { isOver } from '@kakite/core/cards/card'
import { type Job } from '@kakite/core/kept/job'
import { whereIs } from '@kakite/core/places'
import { CameAgain } from '@kakite/ui/moments/again'
import { exampleOf } from '@kakite/ui/moments/offer'
import { NobodyAnswered } from '@kakite/ui/moments/remind-them'
import { EverybodyAnswered, TheyAnswered } from '@kakite/ui/moments/they-answered'
import { FILL_IT_IN } from '@kakite/core/deeds/fill-in'
import { FormWaits } from '@kakite/ui/moments/form'
import { SomebodyWrote } from '@kakite/ui/moments/somebody-wrote'
import { TimeIsUp } from '@kakite/ui/moments/due'
import { IntoCalendar, putsIntoCalendar } from '@kakite/ui/moments/into-calendar'
import { AlsoOn } from '@kakite/ui/moments/also-on'
import { Ear } from '@kakite/ui/moments/ear'
import { EnterContext } from '@kakite/ui/frame/enter'
import { Hears } from '@kakite/ui/frame/hears'
import { staysMs } from '@kakite/core/kept/job-line'
import { madeNow } from '@kakite/core/kept/made'
import { useSaysWhoThatWas, useTellsLine } from '@kakite/ui/moments/remembered'
import { Signing } from '@kakite/ui/moments/signing'
import { useAudience } from '@kakite/ui/look/audience'
import { SignedLink } from '@kakite/ui/moments/signed-link'
import { TheSigner } from '@kakite/ui/moments/signer'
import { hangsInShape, SignerSays } from '@kakite/ui/moments/signer-says'
import { WindowProvider } from '@kakite/ui/parts/which-window'
import { Opened } from '@kakite/ui/places/home/home'
import { ShapeContext } from '@kakite/ui/shape'
import { useHints } from '@kakite/ui/use/hints'
import { useBeside } from '@kakite/ui/use/beside'
import { useIsUp } from '@kakite/ui/use/due'
import { NoteContext, type Said } from '@kakite/ui/use/note'
import { useKeepPhone } from '@kakite/ui/use/phone-camera'
import { SignsContext, useIsSigned } from '@kakite/ui/use/signer'
import { SignerPlacesContext, useSignerPlaces } from '@kakite/ui/use/signer-places'
import { useTheSigner } from '@kakite/ui/use/the-signer'
import { useEngine } from '@kakite/ui/use/provider'
import { useTalkHere } from '@kakite/ui/use/room'
import { useThings } from '@kakite/ui/use/things'
import { useViewed } from '@kakite/ui/use/viewed'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from 'react'
import { mac } from '../bridge.ts'
import { useOffer } from './use-offer.tsx'
import { CallSigner } from './call-signer.tsx'
import { LetMe } from './let-me.tsx'
import { Lid } from './lid.tsx'
import { TalkThere } from './talk-there.tsx'
import { Type } from './type.tsx'
import { Waits } from './waits.tsx'
import { DidBesides, LiesBehind, useDidToo, WhoWaits } from './who-waits.tsx'
import { About, AboutWords } from './about.tsx'
import { Answered } from './answered.tsx'
import { Trash2 } from 'lucide-react'
import { Line as ALine, UNDO_MS, undoes, WAITS_MS } from '@kakite/ui/moments/line'
import { PutIn } from '@kakite/ui/moments/put-in'
import { Versions } from '@kakite/ui/moments/versions'
import { YourWords } from '@kakite/ui/moments/words'
import { OtherApps, useOtherApps } from './other-apps.tsx'
import { usePasses } from '@kakite/ui/use/passes'
import type { Below, Says } from './shown.ts'
import { useLies } from './use-box.ts'
import { useCall } from './use-call.ts'
import { useHeld } from './use-held.ts'
import { useOver } from './use-over.ts'

/** "Sent, 17:49" can be read in that time. */
const SENT_MS = 3_200
const beside = (is: boolean) => void mac.ask('beside', is)
const marksThere = (what: 'selected' | 'letter' | null, part?: string) => mac.ask('signs', what, part)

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
    has,
    controls,
    point,
    place: toOpen,
    now,
    top,
    setTop,
    desk,
    camera,
    isInKakite,
    stayOpen,
    closeCamera,
    about,
    notAbout,
    onGlass,
    clearGlass,
    away,
    next,
    putWaiting,
    take,
    type,
    hang,
    inFront,
    toFront,
    begun,
    begins,
    line,
    open,
    signs,
    means,
    endsSigning,
    stay,
    setEditingLink,
    reviewLink,
  } = useOver()
  const engine = useEngine(),
    { jobOf, cards } = useThings(),
    { viewed, parts, inView } = useViewed(toFront.putJob),
    job = jobOf(viewed),
    [hint, putHint] = useHints(),
    isAway = now.is === 'away'
  // What the shared parts say at the bottom of a window is a line in here.
  useEffect(() => {
    tellsRef.current = ({ words, act, undo, isBin }) => {
      const more = act ?? (undo && undoes(undo)),
        does = () => {
          more?.does()
          next()
        }
      line(words, {
        ...(more && { acts: [{ ...more, does }], lasts: act ? undefined : UNDO_MS }),
        ...(isBin && { done: <Trash2 size={22} aria-hidden /> }),
      })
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
          <Opened key={path} id={id!} isAlone={only !== undefined} />
        </div>,
        { of: id },
      )
    else open(path)
  }
  const last = now.is === 'signing' || now.is === 'typing' ? now.under : undefined
  // Keep the same card mounted through hands-up, typing and folding the camera.
  // Moving it to another branch would discard the review and its undo clock.
  const hanging = now.is === 'says' ? now : last?.is === 'says' ? last : undefined
  /** Nothing of theirs stands here. The camera alone doesn't count. */
  const isFree = isAway || (now.is === 'signing' && !now.under)
  const lying = useLies(),
    goesOn = useBeside({
      begun,
      isThere: (id) => parts.includes(id) || (id === lying?.group && jobOf(id)?.stands !== 'asking'),
      // The camera alone hides nothing: what moved aside under it goes on beside the notch.
      front: hanging && job?.id,
      isFree,
      // Kakite's own window says it there.
      isBusy: isInKakite,
      show: toFront.showJob,
    })
  const { quiet } = useAudience(),
    still = useHeld(now, about),
    theirs = useTheSigner(signs, marksThere),
    places = useSignerPlaces()
  const usual = onGlass === 'pen' ? 'Draw round it' : undefined
  const drawn = onGlass === 'drawing' ? clearGlass : undefined
  // Under an answer about it, or the answers to it, it's clear already. And so it is when they've just seen it signed.
  const isClear =
    about && [last?.is === 'answer' ? last.of : hanging?.about, signs.shown?.of].some((of) => of === about.words)
  const what =
    onGlass === 'round' ? (
      <About drop={clearGlass}>About what you drew round</About>
    ) : (
      about &&
      !isClear &&
      (quiet ? <About drop={notAbout}>About your selection</About> : <AboutWords {...about} drop={notAbout} />)
    )
  // Only where something of ours hangs already: it never comes up by itself for this. Otherwise it's said in the window, or the next time.
  useSaysWhoThatWas(
    useTellsLine(),
    now.is === 'says' || now.is === 'line' || (now.is === 'signing' && now.stays && now.under !== undefined),
  )
  // In a call other people may be looking at this screen too, so nothing comes up on it by itself.
  const isSigned = Boolean(signs.shown),
    call = useCall(),
    [callStands, setCallStands] = useState(false),
    apps = useOtherApps(call, has)
  const stands = isSigned ? 'mine' : callStands ? 'call' : undefined,
    stood = useRef<typeof stands>(undefined),
    stand = useEffectEvent((is: typeof stands) => {
      if (is === stood.current) return
      stood.current = is
      void mac.ask('stand', Boolean(is), is === 'call').then(setTop)
    })
  useEffect(() => stand(stands), [stands])
  const { isThere: calls, isLit, play } = apps,
    isInCall = Boolean(call.now && !call.now.isOver)
  useEffect(
    () =>
      void mac.ask('calling', calls).then((at) => {
        if (at) setTop(at)
      }),
    [calls, setTop],
  )
  useEffect(() => void mac.ask('ring', isLit && !quiet), [isLit, quiet])
  const sharing = Boolean(signs.shown?.link?.address)
  const offer = useOffer(Boolean(camera), (offered) => {
    if (offered.kind === 'letter') {
      if (camera) stay()
      void signs.signTo(offered.words, { isPressed: true, lies: 'letter' })
    }
    if (offered.kind === 'form') void take(FILL_IT_IN, { typed: true, isOffered: true })
    if (offered.kind === 'date') {
      const { title, start, end } = offered
      hang(<IntoCalendar its={putsIntoCalendar(engine, { title, start, end }, begins)} done={next} />)
    }
  })
  /** Something of Kakite's own stands there: beside their picture, if they're on camera. */
  const isDue = Boolean(useIsUp()),
    isAsked = calls || Boolean(offer) || isDue
  const talk = useTalkHere(),
    suspendDesk = useEffectEvent(() => closeCamera())
  useEffect(() => {
    if (camera && (sharing || call.now?.talk || talk)) suspendDesk()
  }, [camera, sharing, call.now?.talk, talk])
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
  const itsCard = hanging?.of ? cards.find(({ id }) => id === hanging.of) : undefined,
    /** One yes can be for several people. It has gone when all of theirs have. */
    hasGone = Boolean(
      itsCard &&
      cards
        .filter((one) => one === itsCard || (one.group && one.group === itsCard.group))
        .every((one) => isOver(one) && !one.doubt),
    ),
    hasDoneMore = useDidToo(hanging?.of).some(({ step }) => step.stands === 'done')
  /** By itself, so the camera and what they've marked meanwhile stay. */
  const leave = () =>
    itsCard && hasGone && hasDoneMore ? hang(<DidBesides key={itsCard.id} card={itsCard.id} done={next} />) : next()
  const hasCamera = Boolean(desk) && !call.now?.talk,
    /** While they sign, what it's about has stepped aside, and “Stop” with it. */ row = useIsSigned()
      ? undefined
      : places.acts,
    link = signs.shown?.link && <SignedLink signs={signs} review={reviewLink} keyboard={setEditingLink} />,
    signerHangs = Boolean(link) || hangsInShape(theirs, Boolean(row))
  return (
    <WindowProvider path="/home" go={go} isNotch>
      <ShapeContext
        value={{
          inFront,
          hint: putHint,
          say: hang,
          ask: () => {},
          sign: () => {},
          keep: (words, how = {}) => take(words, how),
          inView,
          talks: () => {},
        }}
      >
        <SignsContext value={{ ...signs, means }}>
          <SignerPlacesContext value={places.sets}>
            <EnterContext value={() => open('/you/account')}>
              <Lid
                top={top}
                setTop={setTop}
                isAway={isAway && !isAsked && !signerHangs && !talk}
                isBeside={isAsked && hasCamera}
                camera={camera}
                stay={stayOpen}
                close={closeCamera}
                behind={
                  itsCard &&
                  !quiet &&
                  !sharing &&
                  !isAsked &&
                  !isInKakite && <LiesBehind key={itsCard.id} card={itsCard.id} open={go} />
                }
              >
                {talk ? (
                  <TalkThere talk={talk} top={top} open={open} />
                ) : sharing ? (
                  link
                ) : (
                  <>
                    {desk && hasCamera && (
                      <div
                        className="mac-camera"
                        onPointerEnter={() => point(true)}
                        onPointerLeave={() => point(false)}
                      >
                        <Phone />
                        <Signing
                          desk={desk}
                          says={
                            isAsked
                              ? undefined
                              : (usual ??
                                hint?.says ??
                                (quiet ? undefined : exampleOf(camera?.offered)) ??
                                (under?.is === 'says' ? under.asks : undefined))
                          }
                          got={(words, signed) => void take(words, { signed })}
                          close={closeCamera}
                          type={() => type(under)}
                        />
                      </div>
                    )}
                    {desk && !isAsked && !isInKakite && !itsCard && !quiet && (
                      <WhoWaits not={[hanging?.of, hanging && viewed, lying?.id, ...parts]} open={go} />
                    )}
                    {offer}
                    <TimeIsUp />
                    <CameAgain isBusy={!isFree} close={next} />
                    <SomebodyWrote isBusy={!isFree} close={next} />
                    <NobodyAnswered isBusy={!isFree} close={next} />
                    <EverybodyAnswered isBusy={!isFree} close={next} />
                    <FormWaits isBusy={!isFree} close={next} />
                    <OtherApps apps={apps} waits={cards.length} isInKakite={isInKakite} open={open} />
                    {under && under.is !== 'says' && <Under {...under} wipe={drawn} passes={next} />}
                    {controls && <PutIn does={controls} point={point} />}
                    {hanging && (
                      <Hung
                        what={
                          <>
                            {hanging.what}
                            {hanging.more}
                          </>
                        }
                        job={job}
                        away={leave}
                        isHeld={now.is === 'typing'}
                        hasGone={hasGone && !hanging.more}
                      />
                    )}
                    {now.is === 'signing' && what}
                    {now.is === 'answer' && <Answered {...now} wipe={drawn} leaves={() => away(true)} />}
                    {now.is === 'versions' && <Versions key={now.all.length} {...now} gone={now.next} />}
                    {now.is === 'writing' && (
                      <YourWords words={quiet ? 'Writing' : now.words} isRead>
                        {now.looksAt ? `Looking at ${now.looksAt}` : still}
                      </YourWords>
                    )}
                    {now.is === 'line' && <ALine key={now.says} {...now} gone={now.next} />}
                    {now.is === 'waits' && (
                      <Waits
                        key={quiet ? now.words : undefined}
                        {...now}
                        isOnCamera={Boolean(desk)}
                        put={putWaiting}
                        toOpen={toOpen}
                        away={away}
                      />
                    )}
                    {link && <div className="reply hangs">{link}</div>}
                    <SignerSays its={theirs} press={signs.press} close={endsSigning} row={row} hasStop={hasCamera} />
                    {now.is === 'letMe' && <LetMe {...now.asks} isToSee={Boolean(now.goOn)} away={() => away()} />}
                    {now.is === 'typing' && (
                      <>
                        {now.under && now.under.is !== 'says' && <Under {...now.under} wipe={drawn} />}
                        <Type begins={toFront.holdOn} take={(words) => void take(words, { typed: true })} />
                        {what}
                      </>
                    )}
                  </>
                )}
              </Lid>
              <Ear
                jobs={goesOn}
                isNarrow={!isFree || isAsked}
                shows={beside}
                front={parts}
                round={(one) => hang(<TheyAnswered key={one.id} round={one} close={next} />)}
                look={toFront.showJob}
                list={() => hang(<AlsoOn look={toFront.showJob} also={goesOn.map(({ id }) => id)} done={next} />)}
              />
              <Hears isSeen={isInCall} isLoud={isInCall || Boolean(play.now)} />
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
              {!sharing && <TheSigner its={theirs} close={signs.close} />}
            </EnterContext>
          </SignerPlacesContext>
        </SignsContext>
      </ShapeContext>
    </WindowProvider>
  )
}

function PlaySigner({
  play,
  ...how
}: {
  play: ReturnType<typeof useOtherApps>['play']
  isHidden: boolean
  stands: (is: boolean) => void
}) {
  const { now, talkNow, notThis } = play
  return (
    now && (
      <CallSigner
        isPlayed
        talkNow={talkNow}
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
  isHeld,
  hasGone,
}: {
  /** They're typing what it waits for. The camera alone is no reason: it's always on. */ isHeld: boolean
  /** It went, and it says so. */ hasGone: boolean
  what: ReactNode
  job: Job | undefined
  away: () => void
}) {
  const itsRef = useRef<HTMLDivElement>(null),
    { files } = useThings(),
    made = job && madeNow(job, files)
  usePasses(hasGone ? SENT_MS : isHeld ? undefined : job ? staysMs(job, made?.is) : WAITS_MS, away, itsRef)
  return (
    <div ref={itsRef} role="status">
      {what}
    </div>
  )
}

/** The way to a phone that's this computer's camera is only open while it's needed. */
function Phone() {
  useKeepPhone()
  return null
}

/** The last thing, under the camera or the line to type in. Typing ends when it goes, so there it stays. */
const Under = ({
  passes,
  wipe,
  ...it
}: Exclude<Below, Says> & { wipe: (() => void) | undefined; passes?: () => void }) =>
  it.is === 'answer' ? (
    <Answered {...it} wipe={wipe} />
  ) : it.is === 'versions' ? (
    <Versions key={it.all.length} {...it} gone={passes && it.next} />
  ) : (
    <ALine key={it.says} {...it} gone={passes && it.next} isQuiet />
  )
