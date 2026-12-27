import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { aboutCall } from '@app/core/calls/about'
import { asStart, type CallNow } from '@app/core/calls/desk'
import { type CallOrder, showCall } from '@app/core/calls/mirror'
import { EXAMPLE_ANSWER, type Way } from '@app/core/constants/calls'
import type { Language } from '@app/core/i18n'
import type { MacWords } from '@app/core/i18n/mac'
import { macCallWords } from '@app/core/i18n/mac-calls'
import type { SigningWords } from '@app/core/i18n/signing'
import { asWatched } from '@app/core/i18n/watching'
import { askMac, hearMac } from '@app/core/mac/ask'
import type { News, Settings, Target } from '@app/core/mac/contract'
import { macSound } from '@app/core/mac/sound'
import type { Send, Sent } from '../calls/call-answer'
import { isBusy } from '../signing/controls'
import { useCallAnswer } from './use-call-answer'
import { useCallDesk } from './use-call-desk'
import { useSoundFacts } from './use-kept'
import { mayRemember, useKnownInCall } from './use-memory'
import type { Teller } from './use-teller'
import { useWatching } from './use-watching'

/** Long enough to look up from the call, and short enough to be gone when they don't want it. */
const OFFERED_FOR_MS = 20_000
const OVER_FOR_MS = 30_000

export type CallHang = 'offer' | 'facts' | 'opening' | 'on' | 'trouble' | 'over'

const hangOf = ({ step, trouble }: CallNow): CallHang | undefined => {
  if (step === 'on' || step === 'back') return 'on'
  if (step === 'over') return 'over'
  if (step !== 'rest') return 'opening'
  return trouble ? 'trouble' : undefined
}

type PanelCallWiring = {
  settings: Settings
  base?: string
  language: Language
  signing: SigningWords
  mac: MacWords
  /** She signs whatever the panel gives her, one thing at a time. */
  teller: Teller
  /** The pointer is on the panel, so nothing goes away under it. */
  isOver: boolean
  mayFilm: boolean
  onAskFirst: () => void
  /** The panel has the keyboard now, or gives it back. */
  onKeys: (isOn: boolean) => void
}

/** The call a Mac is following. It lives here, under the camera, and the window shows the same one. */
export function usePanelCall({ settings, base, language, signing, mac, teller, isOver, mayFilm, onAskFirst, onKeys }: PanelCallWiring) {
  const [now, desk] = useCallDesk({ base, language, mac: macSound })
  const watching = useWatching(now.said, () => desk.get().said, teller)
  const known = useKnownInCall(now)
  const soundFacts = useSoundFacts()
  const [wanted, setWanted] = useState<Way>()
  // What they agree to is about what comes next, not about the last one.
  const isVideo = wanted ? wanted === 'watch' : now.isWatching === true
  const words = isVideo ? asWatched(macCallWords(language), language) : macCallWords(language)
  const [offer, setOffer] = useState<News['call']>(null)
  const [isOverSeen, setIsOverSeen] = useState(false)
  const [target, setTarget] = useState<Target>()
  /** They pressed the key that does while signing, so it's said as soon as it's read. */
  const [wantsSaid, setWantsSaid] = useState(false)

  const toChat = async (text: string): Promise<Sent | undefined> => {
    // The keyboard goes back to their app first, or the words would land here.
    onKeys(false)
    await askMac('mode', 'open')
    // With nothing on the panel to say where it goes, it goes where they are.
    if (!card) await askMac('target')
    const { how, now: elsewhere } = await askMac('put', text)
    if (how === 'other-app') {
      // The key says the new name, so the next press is a choice.
      setTarget(elsewhere)
      return undefined
    }
    if (how === 'password') await askMac('copy', text)
    if (how === 'copied' || how === 'password') return { how: 'copied' }
    const name = target?.name ?? ''
    return { how: 'put', into: how === 'typed' ? mac.panel.done.typed(name) : mac.panel.done.put(name) }
  }
  const { stage, answer, quick, send, isUnanswered, forgetSent } = useCallAnswer({
    now,
    desk,
    base,
    deviceId: settings.camera ?? undefined,
    mayFilm,
    onAskFirst,
    // Keys that aren't typed into us reach us another way.
    isPaused: true,
    isInSight: () => true,
    toChat,
    chatName: settings.putsIn && target && !target.isOurs ? mac.panel.put(target.name) : undefined,
    language,
    words,
    signing,
  })
  const { view, read, act } = stage
  const { typed } = answer
  const readId = read?.id
  /** What's waiting to be sent. Where it would go is looked up as soon as there's something, so the key can say it. */
  const card = typed === undefined ? readId : 'typed'
  useEffect(() => {
    if (card) void askMac('target').then((app) => setTarget(app ?? undefined))
  }, [card])

  /** Who it's with. Only from what they let us see: the call's own window, their calendar and what's kept. */
  const aboutIt = async () => {
    const seen = settings.seesFront || settings.readsNames ? await askMac('frontHere').catch(() => undefined) : undefined
    const { app, site, title } = seen?.front ?? {}
    const where = offer?.name ?? app
    return aboutCall({ where, window: title, names: seen?.names }, mayRemember([where, site]))
  }
  const start = (way: Way) => {
    setOffer(null)
    setWanted(undefined)
    setIsOverSeen(false)
    forgetSent()
    void desk.start({ ...asStart(way, 'mac'), about: way === 'mac' || way === 'mic' ? aboutIt() : undefined })
  }
  const begin = (way: Way) => {
    if (soundFacts.isRead(way)) return start(way)
    setOffer(null)
    setWanted(way)
  }
  const onOrder = useEffectEvent((order: CallOrder) => {
    // The window has shown them where the sound goes already.
    if (order.do === 'start') start(order.way)
    else if (order.do === 'end') desk.end()
    else if (order.do === 'close') desk.close()
    else if (order.do === 'write-again') desk.writeAgain()
    else if (order.do === 'sign') desk.sign(order.isOn)
    else if (order.do === 'keep') void desk.keep()
    else desk.hearExample(order.isOn)
  })
  const shown = useRef<ReturnType<typeof showCall>>(undefined)
  useEffect(() => {
    shown.current = showCall(desk, (order) => onOrder(order))
    return () => shown.current?.stop()
  }, [desk])
  useEffect(() => hearMac('call', setOffer), [])

  const isGoing = now.step !== 'rest' && now.step !== 'over'
  const following = isGoing ? (now.isWatching ? 'captions' : 'call') : null
  useEffect(() => void askMac('calling', following), [following])

  const step = hangOf(now)
  // One they've put away doesn't stand in the way of the next offer.
  const shownStep = step === 'over' && isOverSeen ? undefined : step
  const hang: CallHang | undefined = wanted ? 'facts' : (shownStep ?? (offer ? 'offer' : undefined))

  useEffect(() => {
    if (isOver || (hang !== 'offer' && hang !== 'over')) return
    const timer = setTimeout(
      () => {
        if (hang === 'offer') return setOffer(null)
        setIsOverSeen(true)
        // Its notes are kept. Next time they open the window it starts with a new call, not with this one.
        if (!shown.current?.isWatched()) desk.close()
      },
      hang === 'offer' ? OFFERED_FOR_MS : OVER_FOR_MS,
    )
    return () => clearTimeout(timer)
  }, [hang, isOver, desk])

  const sendShown = (how: Send) => {
    if (typed?.trim()) return void send(how, typed.trim())
    // Two readings that differ: they pick one first, on the card.
    if (!read || (read.view.readings && !read.view.isEdited)) return
    void send(how, read.view.text)
  }
  const sayNow = useEffectEvent(() => {
    if (!wantsSaid) return
    setWantsSaid(false)
    sendShown('say')
  })
  useEffect(() => {
    // Not in the middle of drawing: saying it changes what's drawn.
    const soon = readId ? setTimeout(() => sayNow()) : undefined
    return () => clearTimeout(soon)
  }, [readId])

  return {
    now,
    words,
    isVideo,
    hang,
    offer,
    answer: { ...answer, onTyped: (text?: string) => { onKeys(text !== undefined); answer.onTyped(text) } },
    quick: { ...quick, onType: quick.onType && (() => { onKeys(true); quick.onType?.() }) },
    view,
    level: desk.level,
    /** Captions of something that's playing. They wait under whatever else they do here. */
    isWatching: now.isWatching === true && (hang === 'on' || hang === 'over'),
    watching,
    known,
    keep: () => void desk.keep(),
    again: () => begin(now.isWatching ? 'watch' : (now.from ?? 'mac')),
    begin,
    act: {
      agree: () => {
        soundFacts.agree(wanted ?? 'mac')
        start(wanted ?? 'mac')
      },
      end: desk.end,
      sign: desk.sign,
      letHerAnswer: now.from === 'example' && isUnanswered ? () => stage.playSample(EXAMPLE_ANSWER) : undefined,
      signNow: stage.signNow,
      /** Puts away whatever hangs there, and ends what was only beginning. */
      close: () => {
        if (hang === 'facts') setWanted(undefined)
        else if (hang === 'offer') setOffer(null)
        else if (hang === 'over') setIsOverSeen(true)
        else if (hang === 'trouble') desk.clearTrouble()
        else desk.close()
      },
    },
    /** While a call is on, the two keys belong to it: one answers, the other says it aloud. */
    press: (key: 'sign' | 'act' | 'escape') => {
      const { phase } = view
      if (key === 'escape') return isBusy(view) ? act.cancel() : undefined
      if (now.saying !== undefined || (read && stage.isLateStop())) return
      if (phase === 'asking' || phase === 'opening') return act.cancel()
      if (phase === 'signing') {
        setWantsSaid(key === 'act')
        return act.stop()
      }
      if (phase === 'reading' || phase === 'recording') return
      if (read || typed?.trim()) return sendShown(key === 'act' ? 'say' : answer.leads)
      if (key === 'sign') act.sign()
    },
  }
}
