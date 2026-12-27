import { useActorRef, useSelector } from '@xstate/react'
import { useEffect, useEffectEvent, useState } from 'react'
import { createActor } from 'xstate'
import { cameraIsAllowed } from '@app/core/signing/camera'
import type { Front } from '@app/core/front/contract'
import { type Line, connectAhead, prepareAhead } from '@app/core/signing/line'
import { keepSentence } from '@app/core/kept/keep'
import { earlierNow, followAnswer } from '@app/core/mind/earlier'
import { holdWhileReading } from '@app/core/kept/unread'
import { loadHandFinder } from '@app/core/signing/hands'
import { fetchPacker } from '@app/core/signing/recording'
import { isKeeping, keptNow, WRITE_IN } from './use-kept'
import { mayRemember, remembersNow } from './use-memory'
import { mineNow, noticeFix } from './use-mine'
import { type Command, commandIn } from '@app/core/mine/commands'
import { isWritten } from '@app/core/mine/languages'
import { shortcutIn } from '@app/core/mine/shortcuts'
import { hintOf } from '@app/core/mine/words'
import { letGo, type SentenceActor, sentenceMachine, untouchedOf } from '@app/core/signing/sentence'
import { createSights } from '@app/core/signing/sights'
import { type Read, turnMachine } from '@app/core/signing/turn'

/** Once they use it, because until then every letter they type is a change. */
const noticeFixIn = (actor: SentenceActor) => {
  const using = actor.subscribe((now) => {
    if (now.matches({ placing: 'open' })) return
    using.unsubscribe()
    const { edited, shortcut } = now.context
    if (edited !== undefined && !shortcut) noticeFix(untouchedOf(now), edited)
  })
}

const whenIdle = (work: () => void) => {
  if (!('requestIdleCallback' in globalThis)) {
    const timer = setTimeout(work, 1_500)
    return () => clearTimeout(timer)
  }
  const id = requestIdleCallback(work, { timeout: 4_000 })
  return () => cancelIdleCallback(id)
}

/** Answering in a call: over the call's own line, as words and nothing else, and in sight even when this page isn't. */
export type InCall = { lend: () => Line | undefined; isInSight: () => boolean }

/** They signed "delete that", or another sign that changes what's written. True if there was something to do it to. */
export type OnCommand = (command: Command, read: Read) => boolean

type DeskWiring = {
  /** One of ours, or the id of one of their ways to write. */
  level: string
  /** Our server's address, for the Mac app. */
  base?: string
  /** What's in front of them when they start: the message they're answering. */
  front?: () => Front | undefined
  /** They ended it with the key that does things. */
  wantsDone?: () => boolean
  call?: InCall
  onCommand?: OnCommand
  /** Something else asked for these words, such as how a text should change. True if it took them, and then no sentence is made. */
  onAsked?: (read: Read) => boolean
  /** Names that stood on their screen when they began, to spell by. */
  namesOnScreen?: () => readonly string[]
  /** The shortcuts on their Mac they ticked, by name. */
  canRun?: readonly string[]
}

const never = () => false
const hintNow = () => hintOf(mineNow().words)

/** One place to sign: the turn, and the sentence it last left behind. */
export function useDesk({ level, base, front, wantsDone, call, onCommand, onAsked, namesOnScreen, canRun }: DeskWiring) {
  const isInCall = call !== undefined
  const [sights] = useState(createSights)
  const [sentence, setSentence] = useState<SentenceActor>()
  const turn = useActorRef(turnMachine, { input: { base, onSight: sights.tell, lend: call?.lend, hint: hintNow } })
  const resting = useSelector(turn, (snapshot) => snapshot.matches('rest'))
  const isShowing = useSelector(turn, (snapshot) => snapshot.matches('working') && snapshot.context.source.kind === 'sample')

  // Started here and not inside `setSentence`: React may run that twice, and each sentence costs money.
  const write = (read: Read, isWords = isInCall, typed?: 'send' | 'do') => {
    letGo(sentence)
    const isTyped = typed !== undefined
    const to = keptNow('device', WRITE_IN)
    const next = createActor(sentenceMachine, {
      input: { read, base, front: front?.(), remembers: remembersNow(), earlier: isWords ? undefined : earlierNow(), level: isTyped ? 'raw' : level, isWords, wantsDone: isTyped || (!isWords && wantsDone?.()), sends: typed === 'send' ? read.words.text : undefined, mine: mineNow(), onScreen: namesOnScreen?.(), canRun: isWords ? undefined : canRun, to: !isInCall && !isTyped && isWritten(to) ? to : 'en' },
    }).start()
    if (isTyped) return setSentence(next)
    if (read.source.kind !== 'sample') {
      followAnswer(next)
      noticeFixIn(next)
    }
    // An example was never theirs, so it isn't kept.
    if (isKeeping() && read.source.kind !== 'sample') keepSentence(next, { /* A call is remembered as a whole, once it's over. */ mayRemember: isInCall ? never : mayRemember, base }, read.source.kind === 'camera' ? sights.lastDrawn() : undefined)
    setSentence(next)
  }
  const onRead = useEffectEvent((read: Read) => {
    if (read.source.kind === 'camera' && onAsked?.(read)) return
    const command = read.source.kind === 'camera' ? commandIn(read.words.text) : undefined
    // A short cut they named "send it" themselves is theirs.
    const isTheirs = command && shortcutIn(read.words.text, mineNow().shortcuts) !== undefined
    if (!command || isTheirs || !onCommand?.(command, read)) write(read)
  })
  useEffect(() => {
    const heard = turn.on('read', ({ read }) => onRead(read))
    return () => heard.unsubscribe()
  }, [turn])

  useEffect(() => holdWhileReading(turn, isKeeping), [turn])

  // Everything slow happens before the press, and after the page can be used.
  // The hand finder is by far the biggest thing here, so it's never fetched beside an example, and what they need first comes first.
  useEffect(() => (isShowing ? undefined : whenIdle(() => void fetchPacker().then(loadHandFinder))), [isShowing])
  useEffect(() => {
    if (!resting || isInCall) return
    return whenIdle(() => void cameraIsAllowed().then((allowed) => allowed && prepareAhead(base)))
  }, [resting, base, isInCall])

  // A hidden page must not go on filming.
  const isOutOfSight = useEffectEvent(() => document.visibilityState === 'hidden' && !call?.isInSight())
  useEffect(() => {
    const leave = () => {
      if (isOutOfSight()) turn.send({ type: 'stop' })
    }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [turn])

  /** Words nobody signed just now: typed, or an answer they pressed. They go out as they stand, or say what they want done. */
  const writeTyped = (text: string, typed: 'send' | 'do') => write({ id: crypto.randomUUID(), words: { text, confidence: null, segments: [] }, clip: new Blob([]), mirrored: false, source: { kind: 'typed' }, from: 'live' }, false, typed)

  return { turn, sentence, setSentence, writeTyped, /** Those were the words after all. */ write: (read: Read) => write(read, true), sights, connectAhead: () => isInCall || connectAhead(base) }
}

export type Desk = ReturnType<typeof useDesk>
