'use client'

import { useSelector } from '@xstate/react'
import { Hand, History, Settings as Gear, X } from 'lucide-react'
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { PRODUCT_NAME } from '@app/core/constants/product'
import type { Front } from '@app/core/front/contract'
import { frontWords } from '@app/core/i18n/front'
import { macCallPanel } from '@app/core/i18n/mac-calls'
import { watchingWords } from '@app/core/i18n/watching'
import { keyCaps, macSigningWords, macWords } from '@app/core/i18n/mac'
import { readingWords } from '@app/core/i18n/reading'
import { type SendingWords, sendingWords } from '@app/core/i18n/sending'
import { askMac, hearMac } from '@app/core/mac/ask'
import { handOver } from '@app/core/mac/handover'
import { type Kind, kindOf, levelKey, sendKeyOf } from '@app/core/mac/kinds'
import type { Command } from '@app/core/mine/commands'
import type { Correction } from '@app/core/mine/words'
import { letGo, outOf } from '@app/core/signing/sentence'
import type { Read } from '@app/core/signing/turn'
import { type Tip, TIPS_KEPT, tipHad, tipNow } from '@app/core/mac/tips'
import type { KeyPress, Mode, News, PutResult, ScreenNow, Settings, Target } from '@app/core/mac/contract'
import { Mark } from '../components/mark'
import { RAN, RUNS } from '../doing/keys'
import { Known } from '../front/known'
import { DeviceProvider, useDevice } from '../frame/device'
import { useLook } from '../hooks/use-front'
import { FACTS_READ, keepNow, keptNow, useKept } from '../hooks/use-kept'
import { useKeptTurns } from '../hooks/use-kept-turns'
import { useLetter } from '../hooks/use-letter'
import { mayRemember, useWorthKnowing } from '../hooks/use-memory'
import { useMorning } from '../hooks/use-morning'
import { rememberLater } from '@app/core/memory/later'
import { macLanguage, useMacDevice, useMacScreen, useMacSettings } from '../hooks/use-mac'
import { type Put, useStage } from '../hooks/use-stage'
import { useRewrite } from '../hooks/use-rewrite'
import { useTeller } from '../hooks/use-teller'
import { usePanelCall } from '../hooks/use-panel-call'
import { usePanelFilm } from '../hooks/use-panel-film'
import { useSharedNotes } from '../hooks/use-shared-notes'
import { useUnread } from '../hooks/use-unread'
import { useWaiting } from '../hooks/use-waiting'
import { MorningCard } from '../waiting/morning-card'
import { saysWhy } from '../reading/read-screen'
import { Signing } from '../reading/signing'
import { isBusy } from '../signing/controls'
import { canTryAgain, Facts, TroubleNote, UnreadNote } from '../signing/notices'
import { isHeldUp, sentenceView } from '../signing/view'
import { saysWaiting } from '../signing/waiting-line'
import { CornerButton } from '../signing/you'
import { CallFacts, CallOpening } from '../calls/call-start'
import { CallStrip } from '../calls/call-strip'
import { WatchStrip } from '../calls/watch-strip'
import { Answering } from './answering'
import { CallTroubleBody, ListeningNow, OfferBody } from './call-bodies'
import { type Did, DidBody } from './did-body'
import { AskBody, LateBody, MenuBody, ReadBody, TipBody, VideoBody } from './other-bodies'
import { FilmBody, SendBody } from './film-bodies'
import { RewriteBody } from './rewrite-body'
import { Shell, type Wide } from './shell'
import { Cap, type Nudge, StageBody, TargetIcon } from './stage-body'

const DONE_FOR_MS = 5_000
/** They were doing something else when it was ready. */
const READ_FOR_MS = 30_000
const TIP_FOR_MS = 12_000
const COPIED_FOR_MS = 2_000
/** Long enough that a pointer on its way to the menu bar never opens it. */
const DWELL_MS = 220
const LEAVE_MS = 400

/** Names from the window they're writing in, for the one sentence being signed. Never kept. */
let namesSeen: readonly string[] = []
/** Whether reading names was offered: once, after they first put a name right. */
const NAMES_OFFER = 'names-offer'
/** Whether seeing what they're answering was offered: once, after their first words landed somewhere. */
const FRONT_OFFER = 'front-offer'
const DID_FOR_MS = 9_000

/** How it sounds here. An email and a chat each remember their own. */
const namesOnScreen = () => namesSeen

/** A letter they opened here to answer. What stands in another app's window says which app that is. */
const isLetter = (front?: Front | 'closed' | null): front is Front => typeof front === 'object' && front !== null && front.app === undefined

function useLevel(kind?: Kind) {
  const [level] = useKept('device', levelKey())
  const [here, setHere] = useKept('device', levelKey(kind))
  return [here || level || 'tidy', setHere] as const
}

/** Whether this Mac lets the camera wait for a wave now: not while it's locked, asleep or in a call. */
function useMayWait() {
  const [mayWait, setMayWait] = useState(false)
  useEffect(() => {
    void askMac('mayWait').then(setMayWait)
    return hearMac('mayWait', setMayWait)
  }, [])
  return mayWait
}

type Done = { how: PutResult['how'] | 'undone' | 'swapped' | 'sent' | 'video'; /** A film went, not words. */ isFilm?: boolean; canAllow?: boolean; name: string }
/** One row, so no more than fit beside the line of their voices. */
const KNOWN_IN_PANEL = 2
type Asking = 'camera' | 'screen' | 'typing' | 'typing-next' | 'names' | 'front'

export function PanelApp() {
  const settings = useMacSettings()
  const screen = useMacScreen()
  return settings && screen ? <InMac settings={settings} screen={screen} /> : null
}

function InMac({ settings, screen }: { settings: Settings; screen: ScreenNow }) {
  const device = useMacDevice(settings)
  return (
    <DeviceProvider device={device}>
      <Panel settings={settings} screen={screen} />
    </DeviceProvider>
  )
}

function Panel({ settings, screen }: { settings: Settings; screen: ScreenNow }) {
  const language = macLanguage(settings)
  const words = macSigningWords(language, settings.signKey)
  const mac = macWords(language)
  const reading = readingWords(language)
  const sending = sendingWords(language)
  const signCaps = keyCaps(settings.signKey, language).join(' ')
  const actCaps = keyCaps(settings.actKey, language).join(' ')
  const { base, films, apps } = useDevice()

  const [factsRead, setFactsRead] = useKept('device', FACTS_READ)
  const [target, setTarget] = useState<Target>()
  const [level, setLevel] = useLevel(kindOf(target?.bundleId))
  /** They pressed the key of one of their own ways. It counts for this sentence only. */
  const [way, setWay] = useState<string>()
  /** The words we last put somewhere, for a sign that changes them. */
  const [there, setThere] = useState<{ text: string; app?: string }>()
  const [did, setDid] = useState<Did & { read: Read }>()
  /** What they're answering. Null once they've left it out of this one. */
  const [front, setFront] = useState<Front | 'closed' | null>()
  const [isAskingFacts, setIsAskingFacts] = useState(false)
  const [asking, setAsking] = useState<Asking>()
  const [nudge, setNudge] = useState<Nudge>()
  const [last, setLast] = useState<Put>()
  /** What the last sentence answered, for when it's taken out again. */
  const [answered, setAnswered] = useState<Front>()
  const mayWait = useMayWait()
  const [done, setDone] = useState<Done>()
  const [tip, setTip] = useState<Tip>()
  const [isMenu, setIsMenu] = useState(false)
  const [isOver, setIsOver] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  const [isReading, setIsReading] = useState(false)
  const [isPointing, setIsPointing] = useState(false)
  const [readNote, setReadNote] = useState<string>()
  /** The words they selected or copied, exactly as they stand there, so they can be changed in place. */
  const [picked, setPicked] = useState<string>()
  const [isSlow, setIsSlow] = useState(false)
  /** Someone is carrying a video over. */
  const [isLanding, setIsLanding] = useState(false)
  /** They pressed the key that does while signing, so it's done as soon as it's read. */
  const [wantsDone, setWantsDone] = useState(false)
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined)
  const isPutting = useRef(false)
  const [isReaching, setIsReaching] = useState(false)
  /** Taken out again, an answer they pressed isn't remembered. */
  const forgetReply = useRef<() => void>(undefined)

  const [newest] = useKeptTurns() ?? []
  const letter = useLetter(base, picked === undefined ? undefined : target?.name)
  const teller = useTeller(base)
  const rewriting = useRewrite(base)
  const answering = front && front !== 'closed' ? front : undefined
  const { look, isLooking } = useLook(answering, base)
  const known = useWorthKnowing(answering)
  const { morning, ...day } = useMorning()
  const frontSays = frontWords(language)
  const stage = useStage({
    base,
    front: () => answering,
    wantsDone: () => wantsDone,
    deviceId: settings.camera ?? undefined,
    level: way ?? level,
    onLevel: (next) => {
      setWay(undefined)
      setLevel(next)
    },
    onCommand: (command, signed) => onCommand(command, signed),
    onAsked: ({ words: { text } }) => {
      if (!rewriting.view) return false
      rewriting.act.change({ signed: text })
      return true
    },
    namesOnScreen,
    canRun: settings.macShortcuts.map(({ name }) => name),
    mayFilm: Boolean(factsRead),
    onAskFirst: () => setIsAskingFacts(true),
    isPaused: true,
    onPut: setLast,
  })
  const { view, read, act, review } = stage
  const [unread, forgetUnread] = useUnread()
  const lastNow = useSelector(last?.actor, (snapshot) => snapshot)
  const lastView = lastNow && sentenceView(lastNow)
  const late = lastView?.readings?.secondText
  const isOnStage = !stage.isResting || read !== undefined

  useSharedNotes(settings.sharesNotes)
  const call = usePanelCall({ settings, base, language, signing: words, mac, teller, isOver, mayFilm: Boolean(factsRead), onAskFirst: () => setIsAskingFacts(true), onKeys: setIsTyping })
  const { hang, isWatching, watching } = call
  const callWords = macCallPanel(language)
  const film = usePanelFilm({ language, base, deviceId: settings.camera ?? undefined })
  /** They pressed before the film was made. */
  const [isPending, setIsPending] = useState(false)
  const isInCall = hang === 'on' && !isWatching
  const isCaptioning = hang === 'on' && isWatching
  const watchSays = watchingWords(language)

  const settle = () => {
    letGo(last?.actor)
    setLast(undefined)
  }
  const clear = () => {
    setNudge(undefined)
    setDone(undefined)
    setDid(undefined)
    setTip(undefined)
    setAsking(undefined)
    setIsMenu(false)
    setIsCopied(false)
  }
  const stopRewriting = () => {
    rewriting.act.close()
    teller.stop()
    if (view.phase === 'failed' || view.phase === 'cancelled') stage.close()
  }
  const stopReading = () => {
    stopRewriting()
    setPicked(undefined)
    setIsReading(false)
    setReadNote(undefined)
    letter.act.close()
  }
  /** Whatever is going on here is over, and the camera goes off. */
  const closeStage = () => {
    clear()
    teller.stop()
    setWantsDone(false)
    setFront(undefined)
    stage.close()
    stage.drop()
  }

  const signIn = (key?: string) => {
    clear()
    settle()
    setWantsDone(false)
    setWay(key)
    namesSeen = []
    if (settings.readsNames || settings.seesFront)
      void askMac('frontHere').then(({ front: seen, names, isClosed }) => {
        namesSeen = names
        // A letter they opened to answer, or having left it out, comes first.
        setFront((now) => (now === null || isLetter(now) ? now : (seen ?? (isClosed ? 'closed' : undefined))))
      })
    teller.stop()
    if (isReading) stopReading()
    if (canTryAgain(view.trouble, view.canRetry)) act.retry()
    else act.sign()
  }
  const sign = () => signIn()
  const askMore = () => {
    signIn()
    setWantsDone(true)
  }

  /** Signed "remove my last sentence". It only counts right after we put something here. Otherwise those were the words. */
  const onCommand = (command: Command, signed: Read) => {
    if (!there || there.app !== target?.bundleId || (command === 'send' && !sendKeyOf(target?.bundleId))) return false
    const shown = { command, read: signed, said: signed.words.text.trim(), app: target?.name ?? '' }
    if (command === 'send') {
      setDid(shown)
      return true
    }
    void askMac(command === 'new-line' ? 'newLine' : 'undoPut').then((isDone) => {
      if (isDone) setDid(shown)
      else stage.write(signed)
    })
    return true
  }
  const sendIt = async () => {
    if (!did || did.isRefused) return
    if (!(await askMac('pressSend'))) return setDid({ ...did, isRefused: true })
    setDid(undefined)
    setThere(undefined)
    setDone({ how: 'sent', name: did.app })
  }
  const undoDid = async () => {
    if (!did || !there) return
    if (did.command === 'new-line') await askMac('undoPut')
    else await askMac('put', there.text)
    setDid(undefined)
  }

  const finish = (result: PutResult, name: string, text: string) => {
    if (result.how === 'password') return setNudge('password')
    if (result.how === 'other-app') {
      setTarget(result.now)
      return setNudge('moved')
    }
    if (result.how === 'other-place') return setNudge('elsewhere')
    clear()
    teller.stop()
    setAnswered(answering)
    setFront(undefined)
    settle()
    setWay(undefined)
    setThere(result.how === 'put' || result.how === 'typed' ? { text, app: target?.bundleId } : undefined)
    stage.putIn(result.how === 'copied' || target?.isOurs ? undefined : { name, bundleId: target?.bundleId })
    setDone({ how: result.how, canAllow: result.canAllow, name })
  }
  const put = async () => {
    if (!read || isPutting.current || read.view.written?.step === 'waiting') return
    const text = read.view.out
    isPutting.current = true
    // The keyboard goes back to their app first, or the words would land here.
    setIsTyping(false)
    await askMac('mode', 'open')
    const result = await askMac('put', text).finally(() => (isPutting.current = false))
    finish(result, target?.name ?? '', text)
  }
  const startFilm = () => {
    closeStage()
    settle()
    if (isReading) stopReading()
    film.filming.ask(Boolean(factsRead))
  }
  const sendFilm = () => {
    const signed = stage.sentence?.getSnapshot().context.read
    if (!signed || !read) return
    teller.stop()
    setNudge(undefined)
    setIsCopied(false)
    film.openTurn(signed, read.view.out)
  }
  /** A word they put right under the film is put right in the sentence too. */
  const leaveFilm = () => {
    const fixed = film.isLong ? undefined : film.outgoing.fixed()
    if (fixed) review.edit(fixed)
    setNudge(undefined)
    setIsCopied(false)
    film.close()
  }
  const rememberFilm = (into?: { name: string; bundleId?: string }) => {
    if (film.isLong) return film.says() && rememberLater({ said: film.says(), where: into?.name, base }, mayRemember)
    const fixed = film.outgoing.fixed()
    if (fixed) review.edit(fixed)
    stage.sentAsFilm(into)
  }
  const putFilm = async () => {
    if (isPutting.current || film.now.isBroken) return
    isPutting.current = true
    setNudge(undefined)
    setIsPending(true)
    // The keyboard goes back to their app first, or it would land here.
    setIsTyping(false)
    await askMac('mode', 'open')
    const result = (await film.outgoing.whenMade()) ? await askMac('putFilm').catch(() => undefined) : undefined
    isPutting.current = false
    setIsPending(false)
    if (!result) return
    const { how, canAllow } = result
    if (how === 'password') return setNudge('password')
    if (how === 'other-app') {
      setTarget(result.now)
      return setNudge('moved')
    }
    if (how === 'other-place') return setNudge('elsewhere')
    const isThere = how === 'put' || how === 'typed'
    rememberFilm(isThere && target ? { name: target.name, bundleId: target.bundleId } : undefined)
    film.close()
    closeStage()
    setThere(undefined)
    setDone({ how, isFilm: true, canAllow, name: target?.name ?? '' })
  }
  const copyFilm = () =>
    void askMac('copyFilm').then(() => {
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
    })
  const onFilmKey = () => {
    const { step } = film.filming.now
    if (step === 'ready') return film.filming.start()
    if (step === 'filming') return film.filming.finish()
    if (film.hang === 'send') return target && !target.isOurs ? void putFilm() : film.now.made && copyFilm()
  }
  /** One of the answers it offered. The press puts it where they were writing, and Undo takes it out. */
  const putReply = async (text: string) => {
    if (isPutting.current) return
    isPutting.current = true
    stage.close()
    await askMac('mode', 'open')
    const { how, canAllow } = await askMac('put', text).finally(() => (isPutting.current = false))
    const isThere = how === 'put' || how === 'typed'
    if (!isThere && how !== 'copied') await askMac('copy', text)
    const name = target?.name ?? ''
    forgetReply.current = isThere ? rememberLater({ said: text, front: answering, where: name, base }, mayRemember) : undefined
    closeStage()
    settle()
    setThere(isThere ? { text, app: target?.bundleId } : undefined)
    setDone({ how: isThere ? how : 'copied', canAllow, name })
  }
  /** Signed to them, over their own picture. The camera has to be off for it. */
  const tellThem = (text: string) => {
    if (isBusy(view)) act.cancel()
    teller.tell(text)
  }
  const undo = async () => {
    if (!(await askMac('undoPut'))) return
    forgetReply.current?.()
    setDone(undefined)
    setThere(undefined)
    if (!last) return
    stage.takeBack(last)
    setFront(answered)
    setLast(undefined)
  }
  const keepFirst = () => {
    last?.actor.send({ type: 'keep-first' })
    settle()
  }
  const swapLate = async () => {
    if (!last || !late) return
    const { actor, text } = last
    actor.send({ type: 'pick-second' })
    // In another language it has to be written again first.
    const next = lastView?.written ? await outOf(actor) : late
    const { how } = await askMac('swapPut', { old: text, new: next })
    settle()
    if (how === 'put') setThere({ text: next, app: there?.app })
    setDone({ how: how === 'put' ? 'swapped' : 'copied', name: '' })
  }
  const putLast = async () => {
    if (!newest) return
    clear()
    const text = newest.written?.text ?? newest.text
    const first = await askMac('put', text)
    // They asked for it here, wherever that is by now.
    const { how, canAllow, now } = first.how === 'other-place' ? await askMac('put', text) : first
    if (how === 'put' || how === 'typed') setThere({ text, app: target?.bundleId })
    setDone({ how: how === 'password' || how === 'other-app' || how === 'other-place' ? 'copied' : how, canAllow, name: now?.name ?? target?.name ?? '' })
  }
  const copy = () =>
    void askMac('copy', read?.view.out ?? '').then(() => {
      review.copied()
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), COPIED_FOR_MS)
    })

  const teach = (correction: Correction) => {
    review.teach(correction)
    if (settings.putsIn && !settings.readsNames && !settings.seesFront && !keptNow('device', NAMES_OFFER)) keepNow('device', NAMES_OFFER, 'wanted')
  }

  /** Over the words they selected, if those are still selected. Otherwise it's copied. */
  const putRewritten = async () => {
    const { view: now } = rewriting
    if (!now?.isChanged || now.working || picked === undefined || isPutting.current) return
    isPutting.current = true
    const { how, canAllow } = await askMac('putOver', { old: picked, new: now.text }).finally(() => (isPutting.current = false))
    const isThere = how === 'put' || how === 'typed'
    if (how === 'password' || how === 'other-app') await askMac('copy', now.text)
    clear()
    stopReading()
    setThere(isThere ? { text: now.text, app: target?.bundleId } : undefined)
    setDone({ how: isThere ? how : 'copied', canAllow, name: target?.name ?? '' })
  }

  const openPicked = (text: string) => {
    stopRewriting()
    setPicked(text)
    letter.act.open(text)
  }
  const readSelection = async () => {
    clear()
    setIsReading(true)
    setReadNote(undefined)
    const text = await askMac('selection')
    if (text?.trim()) openPicked(text)
    else if (settings.putsIn && !letter.letter) setReadNote(mac.panel.read.nothing)
  }
  /** The second key, with nothing going on: what they selected is signed to them. With nothing selected they ask, or say what to do. */
  const readOrAsk = async () => {
    const text = settings.putsIn && !isReading ? await askMac('selection') : undefined
    if (text === undefined) return readSelection()
    if (!text?.trim()) return askMore()
    clear()
    setIsReading(true)
    setReadNote(undefined)
    openPicked(text)
  }
  const readCopied = async () => {
    const text = await askMac('paste')
    if (text.trim()) openPicked(text)
    else setReadNote(mac.panel.read.empty)
  }
  const point = async () => {
    clear()
    setIsPointing(true)
    const { picture, isRefused } = await askMac('pointAt')
    setIsPointing(false)
    if (picture) {
      stopRewriting()
      setPicked(undefined)
      setIsReading(true)
      const bytes = Uint8Array.from(atob(picture), (letterOf) => letterOf.charCodeAt(0))
      void letter.act.openFile(new File([bytes], 'screen.png', { type: 'image/png' }))
    } else if (isRefused) setAsking('screen')
  }

  const signChange = () => {
    if (rewriting.view?.working) return
    teller.stop()
    stage.signBeside()
  }
  const onSignKey = (key?: string) => {
    if (isAskingFacts) return
    if (did?.command === 'send' && !did.isRefused) return void sendIt()
    const { phase } = view
    if (phase === 'asking' || phase === 'opening') return act.cancel()
    if (phase === 'signing') return act.stop()
    if (phase === 'reading' || phase === 'recording') return
    if (rewriting.view) return rewriting.view.isChanged ? void putRewritten() : signChange()
    if (read && stage.isLateStop()) return
    // An answer is for them, so there's nothing in it to put anywhere.
    if (phase !== 'rest' || !read || read.view.task?.isDone || read.view.task?.answer) return signIn(key)
    if (key && read.view.shown !== key && !read.view.isEdited) return stage.sentence?.send({ type: 'show', which: key })
    if (read.view.readings && !read.view.isEdited) return setNudge('pick')
    if (isHeldUp(read.view)) return setNudge('answer')
    if (read.view.task?.plan) return setNudge('act')
    void put()
  }
  const onActKey = () => {
    if (isAskingFacts) return
    // With nothing else going on here, the key is for the captions.
    if (isCaptioning && !rewriting.view && !isOnStage && !isReading) return watching.turn()
    setNudge(undefined)
    if (rewriting.view) return view.phase === 'signing' ? act.stop() : isBusy(view) ? undefined : teller.tell(rewriting.view.text)
    if (view.phase === 'signing') {
      setWantsDone(true)
      return act.stop()
    }
    if (view.phase === 'rest' && read) {
      // Meant as "stop, then do it". Nothing that's already waiting may run on it.
      if (stage.isLateStop()) return read.view.task ? undefined : act.doIt()
      const runs = document.querySelector<HTMLElement>(`[${RUNS}]:not(:disabled):not([${RAN}])`)
      if (runs) return runs.click()
      if (isHeldUp(read.view)) return setNudge('answer')
      const { task } = read.view
      if (!task) return act.doIt()
      // They have their answer, or it's done: the same key asks the next thing.
      if (task.answer === undefined && !task.isDone) return
    }
    if (isBusy(view)) return
    const { phase } = letter.view
    if (isReading && phase !== 'empty') {
      const isRunning = phase === 'signing' || phase === 'waiting'
      return letter.send({ type: isRunning ? 'pause' : phase === 'done' || phase === 'ready' ? 'start' : 'go-on' })
    }
    void readOrAsk()
  }

  const onKey = useEffectEvent(({ key, target: now, about: letterText, way: wayOf, isFilm }: KeyPress) => {
    // A word they're still putting right counts as it stands now.
    const { activeElement: typedIn } = document
    if (typedIn instanceof HTMLElement && typedIn.isContentEditable) flushSync(() => typedIn.blur())
    if (isInCall) return isAskingFacts ? undefined : call.press(key)
    if (hang === 'offer') call.act.close()
    if (film.hang) return key === 'sign' ? onFilmKey() : key === 'escape' && film.hang === 'film' ? film.filming.cancel() : undefined
    if (key === 'escape') return isBusy(view) ? act.cancel() : undefined
    // What was cancelled or went wrong was about the app they were in then.
    const isDealtWith = !read || read.view.task?.isDone || (read.view.task?.answer && !read.view.task.isUnknown)
    if (now && !isBusy(view) && isDealtWith) {
      if (now.bundleId !== target?.bundleId) setFront((seen) => (isLetter(seen) ? seen : undefined))
      setTarget(now)
    }
    if (letterText) setFront({ text: letterText })
    if (isFilm) return startFilm()
    if (key === 'sign') onSignKey(wayOf)
    else onActKey()
  })
  const followCall = () => {
    clear()
    stage.close()
    call.begin('mac')
  }
  const caption = () => {
    clear()
    call.begin('watch')
  }
  const onDo = useEffectEvent((what: News['do']) => {
    if (what === 'end-call') return call.act.end()
    if (what === 'follow-call') return isInCall ? undefined : followCall()
    if (what === 'caption') return isInCall || isCaptioning || isBusy(view) || film.hang ? undefined : caption()
    if (isInCall || isBusy(view) || film.hang) return
    if (what === 'read') void readSelection()
    else if (what === 'point') void point()
    else void putLast()
  })
  const onVideoRead = useEffectEvent((name: string) => {
    if (isOnStage || isReading || film.hang) return
    clear()
    setDone({ how: 'video', name })
  })
  useEffect(() => {
    const stops = [
      hearMac('key', (press) => onKey(press)),
      hearMac('do', (what) => onDo(what)),
      hearMac('video', (how) => setIsLanding(how === 'near')),
      hearMac('videoRead', (name) => onVideoRead(name)),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  // The strip goes by itself, unless the pointer is on it.
  useEffect(() => {
    if (!done || isOver) return
    const timer = setTimeout(() => {
      setDone(undefined)
      if ((done.how === 'put' || done.how === 'typed') && !settings.seesFront && !keptNow('device', FRONT_OFFER)) {
        keepNow('device', FRONT_OFFER, 'made')
        return setAsking('front')
      }
      if (keptNow('device', NAMES_OFFER) === 'wanted') {
        keepNow('device', NAMES_OFFER, 'made')
        return setAsking('names')
      }
      const next = tipNow(keptNow('device', TIPS_KEPT), Date.now())
      if (!next || done.how === 'undone' || done.how === 'video') return
      keepNow('device', TIPS_KEPT, tipHad(next, Date.now()))
      setTip(next)
    }, done.how === 'video' ? READ_FOR_MS : DONE_FOR_MS)
    return () => clearTimeout(timer)
  }, [done, isOver, settings.seesFront])
  useEffect(() => {
    if (!did || isOver) return
    const timer = setTimeout(() => setDid(undefined), DID_FOR_MS)
    return () => clearTimeout(timer)
  }, [did, isOver])
  useEffect(() => {
    if (!tip || isOver) return
    const timer = setTimeout(() => setTip(undefined), TIP_FOR_MS)
    return () => clearTimeout(timer)
  }, [tip, isOver])
  useEffect(() => {
    const leave = () => setIsTyping(false)
    addEventListener('blur', leave)
    return () => removeEventListener('blur', leave)
  }, [])

  const over = (isOn: boolean) => {
    setIsOver(isOn)
    void askMac('catchPointer', isOn)
    clearTimeout(hover.current)
    // The way to turn the camera off is right there, and must not move from under the pointer. Neither may who's waiting for them.
    if (isOn && !isMenu && now !== 'wait' && now !== 'due' && now !== 'watch') hover.current = setTimeout(() => setIsMenu(true), DWELL_MS)
    if (!isOn && isMenu) hover.current = setTimeout(() => setIsMenu(false), LEAVE_MS)
  }

  /* ---- What hangs there now ---- */
  const hanging = isPointing
    ? 'rest'
    : isAskingFacts
      ? 'facts'
      : asking
        ? 'ask'
        : film.hang
          ? film.hang
        : hang && !isWatching
          ? 'call'
        : rewriting.view
          ? 'rewrite'
        : isOnStage
          ? 'stage'
          : isReading
            ? 'read'
            : late
              ? 'late'
              : isLanding
                ? 'video'
                : did
                  ? 'did'
                : done
                  ? 'done'
                  : isWatching
                    ? 'watch'
                  : unread
                    ? 'unread'
                    : tip
                      ? 'tip'
                      : isMenu
                        ? 'menu'
                        : morning
                          ? 'due'
                          : 'rest'
  const waiting = useWaiting({
    isOn: settings.waves && mayWait && (hanging === 'rest' || hanging === 'done' || hanging === 'tip' || hanging === 'menu'),
    deviceId: settings.camera ?? undefined,
    onSeen: act.near,
    onWave: () => void askMac('sign', {}),
  })
  const now = hanging === 'rest' && waiting ? 'wait' : hanging
  /** Waiting takes a word's room. What it needs, or that it saw them, takes more. */
  const waitSays = waiting && waiting.state !== 'watching' && waiting.state !== 'opening' ? saysWaiting(waiting.state, words) : undefined
  const isPassing = (now === 'call' && (hang === 'offer' || hang === 'over')) || (now === 'watch' && !isCaptioning)
  const mode: Mode = isTyping ? 'typing' : isBusy(isInCall ? call.view : view) || now === 'film' ? 'busy' : isPassing || now === 'rest' || now === 'wait' || now === 'done' || now === 'did' || now === 'tip' || now === 'due' || now === 'menu' || now === 'video' ? 'resting' : 'open'
  useEffect(() => void askMac('mode', mode), [mode])

  const isChecking = view.phase === 'rest'
  /** While they sign there's only them and what they're answering. */
  const isAnswerable = answering !== undefined && !wantsDone && !read && !(view.phase === 'signing' && view.handsSeen && !isReaching) && view.phase !== 'reading' && view.phase !== 'recording'
  const wide: Wide = { rest: 'strip', wait: waitSays ? 'strip' : 'wait', facts: 'facts', ask: 'sign', call: hang === 'on' ? 'call' : hang === 'over' ? 'strip' : 'facts', stage: isChecking ? 'check' : answering ? 'answer' : 'sign', read: 'read', rewrite: 'rewrite', film: film.filming.now.step === 'facts' || film.filming.now.step === 'trouble' ? 'facts' : 'film', send: 'send', late: 'facts', unread: 'facts', tip: 'facts', due: teller.isOn ? 'check' : 'facts', did: 'facts', done: 'strip', video: 'facts', menu: 'menu', watch: isCaptioning ? 'call' : 'strip' }[now] as Wide
  const close = { call: isInCall ? undefined : call.act.close, ask: () => setAsking(undefined), facts: () => setIsAskingFacts(false), stage: isBusy(view) ? act.cancel : closeStage, read: stopReading, rewrite: isBusy(view) ? act.cancel : stopRewriting, film: film.filming.cancel, send: leaveFilm, late: settle, unread: forgetUnread, tip: () => setTip(undefined), due: () => (teller.stop(), day.close()), did: () => setDid(undefined), done: undefined, video: undefined, menu: undefined, watch: undefined, rest: undefined, wait: () => void askMac('changeSettings', { waves: false }) }[now]

  const left: ReactNode =
    now === 'rest' ? null : now === 'wait' && waiting ? (
      <>
        <Hand aria-hidden className="size-4.5 shrink-0 text-stroke" />
        <output className={waitSays ? '' : 'sr-only'}>{saysWaiting(waiting.state, words)}</output>
      </>
    ) : now === 'menu' ? (
      <>
        <Mark className="size-4.5" /> <span>{PRODUCT_NAME}</span>
      </>
    ) : now === 'read' ? (
      <span>{mac.panel.read.title}</span>
    ) : now === 'rewrite' ? (
      <>
        <TargetIcon target={target} /> <span>{mac.panel.read.rewrite}</span>
      </>
    ) : now === 'tip' || now === 'due' || now === 'video' ? (
      <>
        <Mark className="size-4.5" /> <span>{PRODUCT_NAME}</span>
      </>
    ) : now === 'done' && done ? (
      <DoneName done={done} target={target} words={mac.panel} sending={sending} />
    ) : (now === 'call' && isInCall) || (now === 'watch' && isCaptioning) ? (
      <ListeningNow now={call.now} words={call.words} />
    ) : now === 'watch' ? (
      <>
        <Mark className="size-4.5" /> <output>{watchSays.off}</output>
      </>
    ) : now === 'call' && hang === 'offer' ? (
      <span>{call.offer?.name}</span>
    ) : now === 'call' ? (
      <>
        <Mark className="size-4.5" /> <output>{hang === 'over' ? `${call.words.notes.ended}, ${call.words.notes.minutes(call.now.seconds)}` : PRODUCT_NAME}</output>
      </>
    ) : now === 'stage' && isChecking && (read?.view.task || read?.view.connects) ? (
      // It's something to do, and nothing goes into the app behind this.
      <>
        <Mark className="size-4.5" /> <span>{PRODUCT_NAME}</span>
      </>
    ) : (
      <>
        <TargetIcon target={target} /> <span>{target && !target.isOurs ? target.name : PRODUCT_NAME}</span>
      </>
    )
  const right: ReactNode =
    now === 'menu' ? (
      <>
        <button type="button" aria-label={mac.menu.kept} title={mac.menu.kept} onClick={() => void askMac('openHome', 'kept')}>
          <History aria-hidden />
        </button>
        <button type="button" aria-label={mac.settings.title} title={mac.settings.title} onClick={() => void askMac('openHome', 'settings')}>
          <Gear aria-hidden />
        </button>
      </>
    ) : (now === 'call' && isInCall) || (now === 'watch' && isCaptioning) ? (
      <button type="button" onClick={call.act.end}>
        {call.words.end}
      </button>
    ) : now === 'watch' && !call.now.isKept ? (
      <button type="button" onClick={call.keep}>
        {watchSays.keep}
      </button>
    ) : now === 'watch' || (now === 'call' && hang === 'over') ? (
      <button
        type="button"
        onClick={() => {
          call.act.close()
          void askMac('openHome', 'calls')
        }}
      >
        {now === 'watch' ? watchSays.open : callWords.notes}
      </button>
    ) : now === 'done' && done?.how === 'video' ? (
      <button type="button" onClick={() => void askMac('openHome', 'videos')}>
        {mac.panel.video.open}
      </button>
    ) : now === 'done' && done ? (
      !done.isFilm && (done.how === 'put' || done.how === 'typed' || done.how === 'swapped') ? (
        <button type="button" onClick={() => void undo()}>
          {mac.panel.done.undo}
        </button>
      ) : done.canAllow ? (
        <button type="button" onClick={() => setAsking('typing')}>
          {mac.panel.done.allow}
        </button>
      ) : null
    ) : close ? (
      <button type="button" onClick={close} aria-label={now === 'wait' ? words.wave.off : mac.panel.close} title={now === 'wait' ? `${words.wave.watching} ${words.wave.off}` : undefined}>
        {isBusy(view) && <span className="opacity-75">{mac.panel.escape}</span>}
        <X aria-hidden />
      </button>
    ) : null

  /** Whoever signs their words back to them. */
  const her = (
    <Signing film={teller.view.film} take={teller.view.take} isPlaying={teller.view.phase === 'signing'} label={reading.signer} says={saysWhy(teller.view, language, reading)} onEnded={teller.ended} className="size-full">
      {teller.isOn && (
        <CornerButton onClick={teller.stop} name={reading.stop}>
          <X aria-hidden className="size-5" />
        </CornerButton>
      )}
    </Signing>
  )

  return (
    <Shell
      screen={screen}
      label={mac.panel.label}
      isResting={now === 'rest'}
      isOpen={now !== 'rest' && now !== 'wait' && now !== 'done' && !((now === 'call' || now === 'watch') && hang === 'over')}
      wide={wide}
      left={left}
      right={right}
      onOver={over}
      onPress={() => (now === 'rest' || now === 'wait') && setIsMenu(true)}
      onDrag={(to) => void askMac('drag', to)}
      onTyping={() => setIsTyping(true)}
    >
      {now === 'menu' && (
        <MenuBody mac={mac} signCaps={signCaps} actCaps={actCaps} last={newest?.text} onSign={() => void askMac('sign', {})} onRead={() => void readSelection()} onFilm={() => void askMac('sign', { isFilm: true })} onCall={followCall} onCaptions={caption} onLast={() => void putLast()} />
      )}
      {now === 'facts' && (
        <div className="flex flex-col p-6">
          <Facts
            words={words}
            onNo={() => setIsAskingFacts(false)}
            onYes={() => {
              setFactsRead('yes')
              setIsAskingFacts(false)
              if (isInCall) call.act.signNow()
              else if (rewriting.view) stage.signBeside({ mayNow: true })
              else stage.signNow()
            }}
          />
        </div>
      )}
      {now === 'film' && (
        <FilmBody
          filming={film.filming}
          language={language}
          words={words}
          mac={mac}
          signCaps={signCaps}
          onAgree={() => {
            setFactsRead('yes')
            film.filming.open()
          }}
        />
      )}
      {now === 'send' && (
        <SendBody
          now={film.now}
          note={film.note}
          isPending={isPending}
          nudge={nudge === 'moved' ? mac.panel.moved(target?.name ?? '') : nudge === 'elsewhere' ? mac.panel.elsewhere : nudge === 'password' ? mac.panel.password : undefined}
          isCopied={isCopied}
          language={language}
          mac={mac}
          target={target}
          signCaps={signCaps}
          back={film.isLong ? { name: sending.filmAgain, go: () => (leaveFilm(), startFilm()) } : { name: sending.back, go: leaveFilm }}
          onChange={film.change}
          onTake={film.take}
          onWords={film.outgoing.withWords}
          onAgain={film.outgoing.again}
          onPut={() => void putFilm()}
          onCopy={copyFilm}
          onShare={films?.share}
        />
      )}
      {now === 'ask' && <Ask asking={asking} mac={mac} onAsking={setAsking} />}
      {now === 'call' && hang === 'offer' && call.offer && (
        <OfferBody offer={call.offer} language={language} onYes={() => call.begin(call.offer?.what === 'playing' ? 'watch' : 'mac')} onNo={call.act.close} onNever={() => void askMac('changeSettings', call.offer?.what === 'playing' ? { offersCaptions: false } : { offersCalls: false }).then(call.act.close)} />
      )}
      {now === 'call' && hang === 'facts' && (
        <div className="flex flex-col p-6">
          <CallFacts isVideo={call.isVideo} words={call.words} signing={words} onYes={call.act.agree} onNo={call.act.close} />
        </div>
      )}
      {now === 'call' && hang === 'opening' && (
        <div className="p-6">
          <CallOpening now={call.now} words={call.words} onCancel={call.act.close} />
        </div>
      )}
      {now === 'call' && hang === 'trouble' && (
        <CallTroubleBody now={call.now} language={language} words={call.words} onAgain={call.again} onOpenSettings={() => void askMac('openPane', call.now.from === 'mic' ? 'microphone' : 'sound')} />
      )}
      {now === 'call' && isInCall && (
        <CallStrip now={call.now} answer={call.answer} quick={call.quick} level={call.level} known={call.known.slice(0, KNOWN_IN_PANEL)} language={language} words={call.words} signing={words} isInPanel onSign={call.act.sign} letHerAnswer={call.act.letHerAnswer} onEnd={call.act.end} />
      )}
      {now === 'watch' && isCaptioning && (
        <WatchStrip now={call.now} watching={watching} teller={teller} level={call.level} words={call.words} says={watchSays} caps={actCaps} isInPanel onKeep={call.keep} onEnd={call.act.end} />
      )}
      {now === 'did' && did && (
        <DidBody
          did={did}
          mac={mac}
          language={language}
          signCap={<Cap>{signCaps}</Cap>}
          onBack={there && did.command !== 'send' ? () => void undoDid() : undefined}
          onWrite={() => {
            const { read: signed } = did
            setDid(undefined)
            stage.write(signed)
          }}
          onSend={() => void sendIt()}
        />
      )}
      {now === 'late' && <LateBody second={late ?? ''} words={words} onUse={() => void swapLate()} onKeep={keepFirst} />}
      {now === 'video' && (
        <VideoBody
          words={mac.panel.video}
          onVideo={(carried) => {
            setIsLanding(false)
            void askMac('openHome', 'videos').then(() => handOver(carried))
          }}
        />
      )}
      {now === 'tip' && tip && <TipBody tip={tip} mac={mac} actKeys={keyCaps(settings.actKey, language)} onPoint={() => void point()} />}
      {now === 'due' && morning && (
        <div className={teller.isOn ? 'grid grid-cols-[17rem_minmax(0,1fr)]' : ''}>
          {teller.isOn && <div className="m-3 mr-0 min-h-80 overflow-clip rounded-[1.25rem]">{her}</div>}
          <MorningCard
            morning={morning}
            language={language}
            answered={day.answered}
            onAnswer={async (id) => {
              teller.stop()
              const isOpen = (await apps?.answer(id)) ?? false
              if (isOpen) day.hasAnswered(id)
              return isOpen
            }}
            onOpen={async (id) => (await apps?.open(id)) ?? false}
            onSignIt={teller.isOn ? undefined : teller.tell}
            onDealtWith={day.dealtWith}
            className="px-6 pt-5 pb-4"
          />
        </div>
      )}
      {now === 'unread' && unread && (
        <div className="p-5">
          <UnreadNote
            unread={unread}
            words={words}
            onRead={() => {
              stage.readFile(unread.clip, unread.mirrored)
              forgetUnread()
            }}
            onDrop={forgetUnread}
          />
        </div>
      )}
      {now === 'stage' && (
        <Answering
          front={front ?? undefined}
          look={look}
          isLooking={isLooking}
          known={<Known lines={known} language={language} />}
          words={frontSays}
          isRead={isChecking && read !== undefined}
          hasReplies={isAnswerable}
          onSignIt={tellThem}
          onUse={(text) => void putReply(text)}
          onReach={setIsReaching}
          onStop={() => setFront(null)}
          onAll={() => {
            closeStage()
            setIsReading(true)
            if (answering) letter.act.open(answering.text)
          }}
          onRound={() => {
            closeStage()
            void point()
          }}
        >
          <StageBody
            view={view}
            read={read}
            sights={stage.sights}
            words={words}
            mac={mac}
            language={language}
            target={target}
            signCaps={signCaps}
            actCaps={actCaps}
            nudge={nudge === 'act' && read?.view.task?.isDone ? undefined : nudge}
            isCopied={isCopied}
            isAsking={wantsDone}
            act={{ ...act, sign }}
            review={{ ...review, signIt: teller.tell, teach, askMore }}
            onPut={() => void put()}
            onSend={sendFilm}
            onCopy={copy}
            onClose={closeStage}
            onTyping={() => setIsTyping(true)}
            teller={teller.isOn && her}
          />
        </Answering>
      )}
      {now === 'rewrite' && rewriting.view && (
        <RewriteBody
          view={rewriting.view}
          stage={view}
          language={language}
          words={words}
          mac={mac}
          target={target}
          signCaps={signCaps}
          act={{
            change: rewriting.act.change,
            sign: signChange,
            back: rewriting.act.back,
            leave: stopRewriting,
            use: () => void putRewritten(),
            signIt: letter.letter?.original ? undefined : () => rewriting.view && teller.tell(rewriting.view.text),
          }}
          onStop={act.stop}
          onCancel={act.cancel}
          signer={her}
          trouble={view.phase === 'failed' && view.trouble && <TroubleNote key={view.trouble} trouble={view.trouble} canRetry={view.canRetry} language={language} words={words} onRetry={act.retry} onTakeOver={() => stage.signBeside({ takeOver: true })} />}
        />
      )}
      {now === 'read' && (
        <ReadBody
          view={letter.view}
          letter={letter.letter}
          opening={letter.opening}
          photo={letter.photo}
          trouble={letter.trouble}
          isSlow={isSlow}
          note={readNote}
          canSelect={settings.putsIn}
          language={language}
          words={reading}
          mac={mac}
          actCaps={actCaps}
          onGo={(at) => letter.send(letter.view.phase === 'ready' || letter.view.phase === 'done' ? { type: 'start', at } : { type: 'go', at })}
          onWord={letter.act.explain}
          onDropWord={letter.act.dropWord}
          onPause={() => letter.send({ type: 'pause' })}
          onOn={() => letter.send({ type: 'go-on' })}
          onAgain={() => letter.send({ type: 'start' })}
          onSlow={() => setIsSlow(!isSlow)}
          onEnded={() => letter.send({ type: 'ended' })}
          onAnswer={() => {
            const { letter: opened } = letter
            if (opened) setFront({ text: opened.original ?? opened.english })
            sign()
          }}
          onRewrite={
            picked === undefined
              ? undefined
              : () => {
                  letter.send({ type: 'pause' })
                  rewriting.act.open(picked)
                }
          }
          onPaste={() => void readCopied()}
          onPoint={() => void point()}
        />
      )}
    </Shell>
  )
}

function DoneName({ done: { how, name, isFilm }, target, words: panel, sending }: { done: Done; target?: Target; words: ReturnType<typeof macWords>['panel']; sending: SendingWords }) {
  const { done: words } = panel
  if (how === 'video')
    return (
      <>
        <Mark className="size-4.5" /> <output className="truncate">{panel.video.read(name)}</output>
      </>
    )
  if (how === 'copied') return <output>{`${isFilm ? sending.copied : words.copied}. ${words.paste}`}</output>
  if (isFilm)
    return (
      <>
        <TargetIcon target={target} /> <output className="truncate">{sending.there(name)}</output>
      </>
    )
  if (how === 'sent')
    return (
      <>
        <TargetIcon target={target} /> <output className="truncate">{panel.did.sent(name)}</output>
      </>
    )
  if (how === 'undone') return <output>{words.undone}</output>
  return (
    <>
      <TargetIcon target={target} /> <output className="truncate">{target?.isOurs ? PRODUCT_NAME : how === 'typed' ? words.typed(name) : words.put(name || target?.name || '')}</output>
    </>
  )
}

/** macOS has to be asked for something. Each is asked only when it's needed. */
function Ask({ asking, mac: { allow, names, front, panel }, onAsking }: { asking?: Asking; mac: ReturnType<typeof macWords>; onAsking: (next?: Asking) => void }) {
  if (asking === 'typing')
    return (
      <AskBody
        title={allow.title}
        body={allow.body}
        yes={allow.yes}
        no={allow.no}
        onNo={() => onAsking()}
        onYes={() => {
          onAsking('typing-next')
          void askMac('changeSettings', { putsIn: true }).then(() => askMac('allowTyping'))
        }}
      />
    )
  if (asking === 'names')
    return (
      <AskBody
        title={names.title}
        body={names.body}
        yes={names.yes}
        no={names.no}
        onNo={() => onAsking()}
        onYes={() => {
          onAsking()
          void askMac('changeSettings', { readsNames: true })
        }}
      />
    )
  if (asking === 'front')
    return (
      <AskBody
        title={front.title}
        body={front.body}
        yes={front.yes}
        no={front.no}
        onNo={() => onAsking()}
        onYes={() => {
          onAsking()
          void askMac('changeSettings', { seesFront: true })
        }}
      />
    )
  if (asking === 'typing-next') return <AskBody title={allow.next} body="" yes="OK" onYes={() => onAsking()} />
  const { what, fix, open } = asking === 'screen' ? panel.screen : panel.camera
  return (
    <AskBody
      title={what}
      body={fix}
      yes={open}
      onYes={() => {
        onAsking()
        void askMac('openPane', asking === 'screen' ? 'screen' : 'camera')
      }}
    />
  )
}
