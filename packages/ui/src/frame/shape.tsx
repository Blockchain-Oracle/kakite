// Kakite itself: the black shape. It asks, it answers, and it grows for what it has to say.
import { inDanger } from '@kakite/core/danger'
import { asksToShow, lastSaid, saidPhrase } from '@kakite/core/talk/phrases'
import type { Talk } from '@kakite/core/talk/talk'
import { asksToSign, saidToSigner } from '@kakite/core/signing/to-sign'
import { Hand, ImagePlus } from 'lucide-react'
import {
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { Reply } from '../parts/reply.tsx'
import { lesson } from '../data/phrases.ts'
import { holdPlayed, usePlayed } from '../data/played.ts'
import { isUsedUp } from '../engine/signing.ts'
import { useSecondsLeft } from '../use/signing.ts'
import { useCamera } from '../use/camera.ts'
import { device } from '../data/this-device.ts'
import { useUnfinished } from '../data/unfinished.ts'
import { useThings } from '../data/things.ts'
import { AboutWords, useAbout } from './about.tsx'
import { CONNECT } from './connect.tsx'
import { useCameraEdge } from './camera-edge.ts'
import { deskPage, useDeskCamera } from './desk-camera.ts'
import { AnswerOnPaper, LetterOnPaper, DeskTools, useDeskDraft } from './desk.tsx'
import { Beside } from './beside.tsx'
import { Names } from './answers.tsx'
import { useKeep, WHAT_TO_SAY } from './keep.tsx'
import { useSigner } from './in-the-way.tsx'
import { canGiveWindow, Give, PictureFile } from './seen.tsx'
import { DropHere, Shown, ShowingContext, useShowing } from './showing.tsx'
import { ShapeContext, USUAL, type Ask, type InFront, type SignFor } from './shape-context.ts'
import { TakesContext, useNote } from './note.tsx'
import { Own, SignsContext, TheSigner, useMeant, useSigns, useWaitsForHands, CHANGED, type Meant } from './signer.tsx'
import { Signing } from './signing.tsx'
import type { Signed } from './signing/signed.ts'
import { TalkCamera, THEY_LEARN, THEY_TRY } from './talk-camera.tsx'
import { startedByMistake, useWaves } from './waves.ts'
import { useLeft } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'

const ONLY_A_NAME = 2
const ONLY_ME = 'Only I see this. They don’t hear it.'

export function ShapeAround({ path, children }: { path: string; children: ReactNode }) {
  const engine = useEngine()
  const [ask, setAsk] = useState<Ask>(USUAL)
  const [hint, setHints] = useState<{ says: string; isFirst: boolean }>(),
    setHint = useCallback(
      (says: string | undefined, isFirst = false) => setHints(says === undefined ? undefined : { says, isFirst }),
      [setHints],
    )
  const [answer, setAnswer] = useState<ReactNode>(null)
  const [words, setWords] = useState('')
  const [typing, setTyping] = useState(false)
  const leaveAsk = (event: FocusEvent<HTMLElement>) => {
    if (!words && !event.currentTarget.closest('form')?.contains(event.relatedTarget)) setTyping(false)
  }
  /** `isQuiet`: somebody signs to them, and the camera only waits for their hands. Everything stands as if it wasn't there. */
  const [preview, setPreview] = useState(false)
  const [camera, setSigning] = useState<
      Partial<SignFor> & { byWave?: boolean; byHands?: boolean; isQuiet?: boolean }
    >(),
    signing = camera?.isQuiet ? undefined : camera
  /** Somebody is in front of them. What's signed and typed is for that person, and only the hand here is for me. */
  const [talk, setTalk] = useState<Talk>(),
    teaches = lesson.useNow()
  const [editor, editing] = useState<SignFor>()
  const [capturing, setCapturing] = useState(false)
  const onDesk = deskPage(path)
  const atDesk = onDesk && !talk && !editor
  const continuous = atDesk && Boolean(signing && !signing.byHands)
  const occupied = Boolean(signing && (!continuous || capturing))
  const here = `${path} ${useLeft()}`,
    [at, setAt] = useState({ here, path })
  // DeskDraft remounts us on an account change. Between pages only the
  // camera can travel, never the previous question or destination.
  if (at.here !== here) {
    setAt({ here, path })
    setTyping(false)
    setAnswer(null)
    setWords('')
    setSigning(continuous && deskPage(at.path) ? {} : undefined)
  }

  const showing = useShowing(here, () => setAnswer(null)),
    { given } = showing.now
  const file = useRef<HTMLInputElement>(null)
  const shape = useRef<HTMLElement>(null),
    about = useAbout(here, shape),
    selected = given || talk ? undefined : about.now
  useCameraEdge(shape, continuous)
  const front = useRef<InFront>(undefined)
  const inFront = (what: InFront) => {
    front.current = what
    return () => {
      if (front.current === what) front.current = undefined
    }
  }
  const signs = useSigns(),
    { means, meant } = useMeant(),
    tell = useNote()
  /** What stood here when they began to sign. It makes room for them, and "sign this to me" is still about it. */
  const lately = useRef<{ at: string; what: Meant | undefined }>(undefined),
    makeRoom = () => {
      lately.current = { at: here, what: meant() }
      setAnswer(null)
    }
  const {
    keep,
    stop,
    isWriting,
    currentDraft,
    offer,
    saysWhich,
    toFront: { holdOn, theJob, putJob, showJob },
  } = useKeep(setAnswer, path, showing, about, front, {
    ...signs,
    meant: () => meant() ?? (lately.current?.at === here ? lately.current.what : undefined),
  })
  /** The job that can be seen in here right now, and the one that asked something. Its question stays while they sign the answer. */
  const [viewed, setViewed] = useState<string>(),
    { jobs } = useThings(),
    asks = jobs.find(({ id, stands }) => id === theJob && stands === 'asking')?.question?.says
  const inView = useCallback(
    (job: string) => {
      putJob(job)
      setViewed(job)
      return () => setViewed((now) => (now === job ? undefined : now))
    },
    [putJob],
  )
  // With a picture there, something selected or a question that can be seen, your words are about that and look for nothing.
  const answers = Boolean(asks) && viewed === theJob && !given && !selected,
    finds = ask.finds && !given && !selected && !answers,
    says = talk
      ? 'Or type, and they hear it'
      : answers
        ? 'Your answer?'
        : hint?.isFirst
          ? hint.says
          : given || selected
            ? 'Ask me about this'
            : ask.finds
              ? ask.says
              : (hint?.says ?? ask.says)
  // Their hands came up while something counts down. Reading "stop" would take longer than that.
  const begins = useEffectEvent(() => {
    holdOn(continuous)
    signs.holdOn()
  })
  useEffect(() => {
    if (occupied) begins()
  }, [occupied])
  // Nobody signs to them while they tell me something, and the other person sees that it takes a moment.
  useEffect(() => {
    if (!talk || !signing) return
    talk.hands('up')
    return () => talk.hands('down')
  }, [talk, signing])
  // The same for a video that's signed to them, and there also while Kakite itself signs: one signer at a time.
  const played = usePlayed().its?.talk,
    signsBack = useSigner(signs.shown?.signer)?.phase,
    isWithMe = occupied || signsBack === 'coming' || signsBack === 'signing'
  useEffect(() => {
    if (!played || !isWithMe) return
    holdPlayed(true)
    return () => holdPlayed(false)
  }, [played, isWithMe])
  /** There's something in front of them that could be a message. One or two words aren't. */
  const canAnswer =
    !occupied && !answer && Boolean(given ?? (selected && selected.words.split(/\s+/).length > ONLY_A_NAME))
  // Nothing takes Kakite away in the middle of this, and a newer one waits.
  const isBusy = [useUnfinished(), signing, isWriting, talk].some(Boolean)
  useEffect(() => device().busy?.(isBusy), [isBusy])
  const inside = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()
  useLayoutEffect(() => {
    if (!inside.current) return
    const page = document.documentElement
    const look = new ResizeObserver(([seen]) => {
      const tall = seen?.borderBoxSize[0]?.blockSize
      setHeight(tall)
      // On a phone the short notes stand on top of the shape, however tall it is.
      page.style.setProperty('--shape-height', `${tall ?? 0}px`)
    })
    look.observe(inside.current)
    return () => {
      look.disconnect()
      page.style.removeProperty('--shape-height')
    }
  }, [])

  const hand = useRef<HTMLButtonElement>(null),
    was = useRef(false)
  useEffect(() => {
    // The part that had the keyboard is gone.
    if (was.current && !signing && document.activeElement === document.body)
      hand.current?.focus({ preventScroll: true })
    was.current = Boolean(signing)
  }, [signing])
  // At once, because a phone only opens its keys while your finger is still on the button.
  const type = () => {
    if (signing?.typeInstead) {
      const focus = signing.typeInstead
      flushSync(() => setSigning(undefined))
      focus()
      return
    }
    const sheet = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('.sheet-input, .reading-follow input')
    flushSync(() => {
      setSigning(undefined)
      if ((inApps || inLibrary || onMacPaper) && !sheet) setTyping(true)
    })
    if (sheet?.checkVisibility()) sheet.focus()
    else inside.current?.querySelector<HTMLInputElement>('.ask input')?.focus()
  }
  /** In a place that looks for things, these are still no search: somebody in danger, "sign this page to me", "keep this for when I'm out", "show them how to sign it", and "again" to whoever is signing. */
  const isForKakite = (said: string) =>
    Boolean(inDanger(said, false)) ||
    asksToSign(said) ||
    saidPhrase(said) !== undefined ||
    Boolean(asksToShow(said)) ||
    Boolean(signs.shown && saidToSigner(said))
  const got = (said: string, signed: Signed, target = signing) => {
    setSigning(continuous ? {} : undefined)
    if (target?.got && !(target.finds && (isForKakite(said) || target.command?.(said)))) target.got(said)
    // In a talk: "my turn", and "what did I miss?".
    else if (talk?.asked(said)) return
    // "Keep that for when I'm out": what they've just said there.
    else if (talk && saidPhrase(said) === '' && lastSaid(talk.now.lines))
      void keep(`Keep this as a phrase: ${lastSaid(talk.now.lines)}`, { typed: true })
    // A place that looks for things: what you signed goes where you'd have typed it.
    else if (finds && !isForKakite(said)) setWords(said.replace(/[.!?]+$/, ''))
    else {
      void keep(said, { signed })
      lately.current = undefined
    }
  }

  /** The same as signing "send", and only for what they've just seen signed. */
  const send = (its: string, id: string | undefined) => {
    const it = meant()
    if (it?.words === its && it.how?.mine?.id === id) void keep('Send', { typed: true })
    else tell({ words: CHANGED })
  }

  // What went wrong is signed instead of only written. Not while they're signing themselves.
  const takesRef = use(TakesContext),
    takesIt = useEffectEvent((its: string) => !occupied && !talk && signs.own(its, () => tell({ words: its })))
  useEffect(() => {
    takesRef.current = (its) => takesIt(its)
    return () => {
      takesRef.current = undefined
    }
  }, [takesRef])

  useEffect(() => {
    if (editor) return () => setSigning((now) => (now?.got === editor.got ? undefined : now))
  }, [editor])
  const literal = editor ?? (ask.literal && !talk ? ask.search : undefined)
  const waves = useWaves(!camera && !talk, () => {
    makeRoom()
    setSigning({ ...literal, byWave: true })
  })
  // They signed, and somebody signs back: they go on with their hands. Whoever typed or pressed doesn't get a camera they didn't ask for.
  const { mayBe, isAt } = useWaitsForHands(signs),
    { yes } = useCamera(),
    isUsed = isUsedUp(useSecondsLeft()),
    mayWait = !onDesk && mayBe && Boolean(yes) && !isUsed && !talk,
    [noCamera, setNoCamera] = useState<number>()
  if (mayWait && isAt && !camera && noCamera !== signs.shown?.id) setSigning({ isQuiet: true, byHands: true })
  else if (!mayWait && camera?.isQuiet) setSigning(undefined)
  const close = () => {
    setSigning(undefined)
    if (signs.shown) setNoCamera(signs.shown.id)
    if (signing?.byHands) signs.goOn()
    if (signing?.byWave && startedByMistake(engine)) setAnswer(<WavesTooEasily leave={() => setAnswer(null)} />)
  }

  const [paper, setPaper] = useState<HTMLDivElement | null>(null)
  const outlet = !talk && !given && !selected ? paper : null
  const [letterId, setLetterId] = useState<string>()
  const showLetter = useCallback((id: string) => {
    setLetterId(id)
    return () => setLetterId((now) => (now === id ? undefined : now))
  }, [])
  const onPaper = Boolean(outlet && (viewed || letterId) && answer)

  const draft = useDeskDraft()
  const revision = useRef<object>(undefined)
  useLayoutEffect(() => {
    revision.current = { here, viewed, given, selected, theJob, editor, letter: draft.letter }
  }, [here, viewed, given, selected, theJob, editor, draft.letter])
  // Decide at hands-up. Moving on while the server is reading must never
  // make a delayed "send" apply to a different card or a newer revision.
  const pin = () => {
    const version = revision.current,
      letter = currentDraft(),
      { job, sends, seen } = front.current ?? {}
    const target = ask.literal
      ? ask.search
      : signing?.got
        ? signing
        : !answer && !given && !selected
          ? ask.search
          : undefined
    const field = target?.field?.current,
      before = field?.value
    const writing = document.activeElement
    const editingLetter = Boolean(draft.letter && document.querySelector('.writing-sheet.letter-sheet'))
    const append =
      !editingLetter &&
      !target &&
      !given &&
      !selected &&
      writing instanceof HTMLTextAreaElement &&
      writing.classList.contains('sheet-input') &&
      draft.value.trim()
    const unchanged = draft.guardEdit()
    return (said: string, signed: Signed) => {
      if (
        (editingLetter && !ask.literal) ||
        version !== revision.current ||
        letter !== currentDraft() ||
        job !== front.current?.job ||
        sends !== front.current?.sends ||
        seen !== front.current?.seen ||
        (field && (!field.isConnected || field.value !== before)) ||
        ((append || target?.continuesDraft) && !unchanged())
      )
        return false
      if (append) draft.change(draft.value + (/\s$/u.test(draft.value) ? '' : ' ') + said.trim())
      else got(said, signed, target ?? signing)
      return true
    }
  }

  // Native shortcuts are delivered by the shell. Web shortcuts belong to
  // the desk, so changing pages cannot install a second listener.
  const sign = () => {
    if (!onPaper) makeRoom()
    setSigning(
      literal ??
        (ask.search && !answer && !given && !selected && !talk
          ? ask.search
          : {
              says: talk
                ? ONLY_ME
                : (asks ?? (front.current?.which ? <Names of={front.current.which} /> : saysWhich())),
            }),
    )
  }
  useDeskCamera(atDesk, continuous, sign, close)
  const byKey = useEffectEvent(() => {
    if (signing) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    else sign()
  })
  useEffect(() => device().hearSign?.(() => byKey()), [])

  const answered = Boolean(answer) && !occupied
  const byEscape = useEffectEvent(() => {
    stop()
    showing.stopWaiting()
    setAnswer(null)
  })
  useEffect(() => {
    if (!answered) return
    const shut = (press: KeyboardEvent) => {
      if (press.key !== 'Escape' || press.defaultPrevented) return
      // It had the keyboard, and what had it is going.
      if (inside.current?.contains(document.activeElement)) inside.current.querySelector('input')?.focus()
      press.preventDefault()
      byEscape()
    }
    document.addEventListener('keydown', shut)
    return () => document.removeEventListener('keydown', shut)
  }, [answered])

  // The answer goes first, then what's drawn, and then the picture or what they selected.
  const shut = useEffectEvent((press: KeyboardEvent) => {
    if (press.key === 'Escape' && !press.defaultPrevented) {
      if (selected) about.drop()
      else if (showing.now.marks.length) showing.wipe()
      else showing.close()
    }
  })
  const isOnlyThat = Boolean(given ?? selected) && !answer && !occupied
  useEffect(() => {
    if (!isOnlyThat) return
    const pressed = (press: KeyboardEvent) => shut(press)
    document.addEventListener('keydown', pressed)
    return () => document.removeEventListener('keydown', pressed)
  }, [isOnlyThat])

  // In Kakite's Mac window the hand and shortcut live on the paper.
  // Keep the notch available for an explicit question or active signing.
  const onMacPaper = device().app === 'mac' && path.startsWith('/home/')
  const inApps = path === '/apps' || path.startsWith('/apps/')
  const inLibrary = path === '/library' || path.startsWith('/library/')
  // There the black is you, in the talk.
  const inTalk = path === '/in-person' || path === '/in-person/write'
  const appReply = inApps && answered && Boolean(viewed)
  useEffect(() => {
    if (!appReply) return
    const pane = inside.current,
      previous = document.activeElement
    if (!pane || pane.contains(previous)) return
    const dismiss = pane.querySelector<HTMLElement>('.away')
    dismiss?.focus({ preventScroll: true })
    return () => {
      if (document.activeElement !== document.body && !pane.contains(document.activeElement)) return
      const back =
        previous instanceof HTMLElement && previous.isConnected && previous !== document.body
          ? previous
          : document.querySelector<HTMLElement>('.app-row [aria-pressed=true]')
      back?.focus({ preventScroll: true })
    }
  }, [appReply])
  // Library already has its own search field and a follow-up in the reader.
  // Playing a translation alone must not put a second input over either.
  const desk =
    (((inApps || inLibrary || onMacPaper) && !typing && !words) ||
      path.startsWith('/apps/' + CONNECT + '/') ||
      inTalk ||
      path === '/home' ||
      path === '/' ||
      path === '/window.html') &&
    !answer &&
    !camera &&
    !given &&
    !selected &&
    !ask.finds &&
    !talk &&
    !isWriting &&
    (!signs.shown || inLibrary)
  return (
    <ShapeContext
      value={{
        editing,
        signingEditor: Boolean(editor && signing?.got === editor.got),
        inFront,
        hint: setHint,
        say: setAnswer,
        ask: setAsk,
        sign: setSigning,
        keep,
        inView,
        talks: setTalk,
      }}
    >
      <ShowingContext value={showing}>
        <SignsContext
          value={{
            signTo: async (its, how) => {
              if (!talk || !how?.byItself) await signs.signTo(its, how)
            },
            close: signs.close,
            own: (its, lost) => !talk && signs.own(its, lost),
            means,
            isSigning: signs.isSigning,
          }}
        >
          <DeskTools
            value={{
              continuingDraft: Boolean(signing?.continuesDraft),
              isForKakite,
              onPaper: onPaper ? (viewed ?? letterId) : undefined,
              paper: setPaper,
              endPreview:
                !isWriting && (continuous ? !occupied : preview && signing && !signing.got) ? close : undefined,
              start: sign,
              type,
              hold: holdOn,
              clear: makeRoom,
              active: Boolean(occupied || signs.shown || given || isWriting),
            }}
          >
            {children}
          </DeskTools>
          {given && <Shown key={given.picture} />}
          {showing.isOver && <DropHere />}
          <Beside
            inFront={viewed}
            isListed={path === '/home' || path === '/'}
            look={(job) => {
              if (!continuous) setSigning(undefined)
              showJob(job)
            }}
          />
          <aside
            ref={shape}
            data-desk-camera={continuous || undefined}
            data-with-answer={continuous && !occupied && ((answer && !onPaper) || given || selected) ? '' : undefined}
            hidden={desk || (onPaper && !camera && !signs.shown)}
            data-on-paper={(onPaper && !camera) || undefined}
            className={signing ? 'shape signing' : talk ? 'shape talks' : 'shape'}
            aria-label="Kakite"
            style={height ? { height } : undefined}
          >
            <div className="shape-clip">
              <div className="shape-in" ref={inside}>
                {camera && (
                  <div style={{ display: camera.isQuiet ? 'none' : 'contents' }}>
                    <Signing
                      key={continuous ? 'desk' : 'once'}
                      desk={continuous ? { pin, hands: () => front.current?.hands?.(), busy: setCapturing } : undefined}
                      preview={setPreview}
                      appIdeas={inApps && !answer && !camera.got && !asks && !given && !selected && !camera.isQuiet}
                      says={camera.says}
                      isQuiet={camera.isQuiet ?? false}
                      stays={camera.byHands ?? false}
                      isAnswered={!camera.got && !finds}
                      got={got}
                      close={close}
                      type={type}
                      {...(camera.isQuiet && {
                        began: () => {
                          makeRoom()
                          setSigning({ ...literal, byHands: true })
                        },
                      })}
                    />
                  </div>
                )}
                {talk && (
                  <TalkCamera
                    suspended={Boolean(camera)}
                    talk={talk}
                    type={type}
                    says={teaches === undefined ? undefined : teaches ? THEY_TRY : THEY_LEARN}
                  />
                )}
                <form
                  className="ask"
                  hidden={Boolean(signing)}
                  onSubmit={(sent) => {
                    sent.preventDefault()
                    const said = words.trim()
                    if (talk) {
                      talk.tell(said)
                      setWords('')
                      return
                    }
                    if (!said || (finds && !isForKakite(said))) return
                    void keep(said, { typed: true })
                    setTyping(false)
                    setWords('')
                  }}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onBlur={leaveAsk}
                    className="hand"
                    aria-label={talk ? 'Sign to me, and not to them' : 'Sign'}
                    title={
                      talk
                        ? 'Sign to me, and not to them'
                        : camera?.isQuiet
                          ? 'The camera is on. Lift your hands'
                          : undefined
                    }
                    data-waves={camera?.isQuiet ? 'waiting' : waves === 'off' ? undefined : waves}
                    ref={hand}
                    onClick={sign}
                  >
                    <Hand size={24} strokeWidth={2} aria-hidden />
                  </button>
                  <input
                    onBlur={leaveAsk}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Escape' &&
                        (inApps || inLibrary || onMacPaper) &&
                        !e.nativeEvent.isComposing &&
                        !answer
                      ) {
                        e.preventDefault()
                        setTyping(false)
                        setWords('')
                      }
                    }}
                    aria-label={says}
                    placeholder={
                      waves !== 'off' && !finds && !given && !selected && !hint && !answers
                        ? 'Wave, or type anything'
                        : says
                    }
                    value={words}
                    autoComplete="off"
                    enterKeyHint={finds ? 'search' : 'send'}
                    onChange={(typed) => {
                      holdOn()
                      setWords(typed.target.value)
                    }}
                  />
                  {!given && !ask.finds && !talk && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onBlur={leaveAsk}
                      className="give"
                      aria-label="Give me a picture"
                      title="Give me a picture"
                      onClick={() => {
                        if (canGiveWindow())
                          setAnswer(
                            <Reply
                              small="Drop one anywhere, or paste it"
                              done={() => setAnswer(null)}
                              more={
                                <div className="gap">
                                  <Give />
                                </div>
                              }
                            >
                              <Own>What shall I look at?</Own>
                            </Reply>,
                          )
                        else file.current?.click()
                      }}
                    >
                      <ImagePlus size={22} aria-hidden />
                    </button>
                  )}
                  <PictureFile file={file} giveFile={showing.giveFile} />
                </form>
                {selected && !signing?.got && <AboutWords {...selected} drop={about.drop} />}
                {canAnswer && (
                  <div className="asks">
                    <button type="button" className="dark" onClick={() => void offer()}>
                      {WHAT_TO_SAY}
                    </button>
                  </div>
                )}
                <div role="status" hidden={occupied}>
                  <AnswerOnPaper value={outlet}>
                    <LetterOnPaper value={showLetter}>{answer}</LetterOnPaper>
                  </AnswerOnPaper>
                </div>
              </div>
            </div>
          </aside>
          <TheSigner
            signs={signs}
            send={send}
            review={(id) => {
              putJob(id)
              showJob(id)
            }}
            change={() => {
              makeRoom()
              setSigning({ says: 'What should change?' })
            }}
          />
        </SignsContext>
      </ShowingContext>
    </ShapeContext>
  )
}

/** Waving is only good while it's you who starts it. */
const WavesTooEasily = ({ leave }: { leave: () => void }) => {
  const engine = useEngine()
  return (
    <Reply
      more={
        <div className="gap">
          <button
            type="button"
            className="dark white"
            onClick={() => {
              engine.camera.change({ waves: false })
              leave()
            }}
          >
            Stop waiting
          </button>
          <button type="button" className="dark" onClick={leave}>
            Go on
          </button>
        </div>
      }
    >
      Three false starts today. Stop waiting for a wave?
    </Reply>
  )
}
