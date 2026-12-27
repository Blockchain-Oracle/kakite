import { useSelector } from '@xstate/react'
import { useEffect, useEffectEvent, useState } from 'react'
import { spelledIn } from '@app/core/calls/about'
import type { CallDesk, CallNow } from '@app/core/calls/desk'
import { talkInFront } from '@app/core/calls/front'
import { TALK_IN_FRONT_LETTERS, VOICES, type Voice } from '@app/core/constants/calls'
import { letGo } from '@app/core/signing/sentence'
import type { Language } from '@app/core/i18n'
import type { CallWords } from '@app/core/i18n/calls'
import type { SigningWords } from '@app/core/i18n/signing'
import type { AnswerProps, Send, Sent } from '../calls/call-answer'
import type { Quick } from '../calls/call-parts'
import { isBusy } from '../signing/controls'
import { sentenceView } from '../signing/view'
import { useKept } from './use-kept'
import { useSpeakers } from './use-speakers'
import { type Put, useStage } from './use-stage'

const SENT_FOR_MS = 5_000
const isVoice = (kept: string): kept is Voice => (VOICES as readonly string[]).includes(kept)

export const isListening = ({ step }: Pick<CallNow, 'step'>) => step === 'on' || step === 'back'

type CallAnswerWiring = {
  now: CallNow
  desk: CallDesk
  base?: string
  deviceId?: string
  /** They have read where their video goes. */
  mayFilm: boolean
  onAskFirst: () => void
  /** Something else has the screen. */
  isPaused: boolean
  /** They can see the call, even when this page can't be seen. */
  isInSight: () => boolean
  /** Gets the words into the chat. Undefined when they stayed here, so nothing of them may go. */
  toChat: (text: string) => Promise<Sent | undefined>
  /** What the key for the chat says, where it can do more than copy. */
  chatName?: string
  onOver?: () => void
  language: Language
  words: CallWords
  signing: SigningWords
}

/** Everything about answering in a call: signed or typed, said aloud or put in the chat, and what became of the last one. */
export function useCallAnswer({ now, desk, base, deviceId, mayFilm, onAskFirst, isPaused, isInSight, toChat, chatName, onOver, language, words, signing }: CallAnswerWiring) {
  const [level, setLevel] = useKept('device', 'level')
  const [voice, setVoice] = useKept('device', 'call-voice')
  const [speaker, setSpeaker] = useKept('device', 'call-speaker')
  const [typed, setTyped] = useState<string>()
  const [sent, setSent] = useState<Sent>()
  const [last, setLast] = useState<Put & { how: Send }>()
  const isOn = isListening(now)
  const speakers = useSpeakers(isOn)
  const lastNow = useSelector(last?.actor, (snapshot) => snapshot)
  const lastRead = lastNow && sentenceView(lastNow)

  const stage = useStage({
    base,
    deviceId,
    call: { lend: desk.lend, isInSight },
    // What they were just asked, and who's asking.
    front: () => talkInFront(desk.get().said, TALK_IN_FRONT_LETTERS, desk.get().about),
    namesOnScreen: () => spelledIn(desk.get().about ?? {}),
    level: level || 'tidy',
    onLevel: setLevel,
    mayFilm,
    onAskFirst,
    isPaused: isPaused || !isOn || now.isWatching === true || typed !== undefined || now.saying !== undefined,
    // An answer that was signed over was never sent, so nothing is left of it.
    onPut: () => {},
  })
  const { view, read } = stage

  const leave = (text: string, how: Send) => {
    setTyped(undefined)
    if (!read || read.view.sample) return stage.drop()
    const actor = stage.sentence
    letGo(last?.actor)
    setLast(actor && { actor, text, how })
    stage.putIn()
  }
  const send = async (how: Send, text: string) => {
    setSent(undefined)
    if (how === 'copy') {
      const result = await toChat(text)
      if (!result) return
      leave(text, how)
      desk.answered(text)
      return setSent(result)
    }
    leave(text, how)
    const wasSaid = await desk.say(text, isVoice(voice) ? voice : 'higher', speaker || undefined).catch(() => undefined)
    if (wasSaid === undefined) setSent({ how: 'not-said', text })
    // Stopped before a word was out: it's theirs again, to change or to send another way.
    else if (!wasSaid && desk.get().step === 'on') setTyped(text)
  }
  useEffect(() => {
    if (sent?.how !== 'copied' && sent?.how !== 'put') return
    const timer = setTimeout(() => setSent(undefined), SENT_FOR_MS)
    return () => clearTimeout(timer)
  }, [sent])

  const forgetLast = () => {
    letGo(last?.actor)
    setLast(undefined)
  }
  const drop = () => {
    stage.drop()
    stage.close()
    setSent(undefined)
    setTyped(undefined)
  }
  // Nothing of an answer outlives the call it was for.
  const clearUp = useEffectEvent(() => {
    stage.act.cancel()
    drop()
    forgetLast()
    onOver?.()
  })
  useEffect(() => {
    let was = false
    return desk.subscribe(() => {
      const isNow = isListening(desk.get())
      if (was && !isNow) clearUp()
      was = isNow
    })
  }, [desk])

  /** The way that's sure to reach them: the chat of a call on this computer, or a voice in the room. */
  const leads: Send = now.from === 'mic' || now.from === 'example' ? 'say' : 'copy'
  const isFree = !isBusy(view) && now.saying === undefined
  const answer: AnswerProps = {
    view,
    read,
    typed,
    onTyped: setTyped,
    sights: stage.sights,
    leads,
    chatName,
    onSend: (how, text) => void send(how, text),
    saying: now.saying,
    onHush: desk.hush,
    sent,
    later:
      last && lastRead?.readings
        ? {
            second: lastRead.readings.secondText,
            use: () => {
              const { secondText } = lastRead.readings ?? { secondText: last.text }
              last.actor.send({ type: 'pick-second' })
              forgetLast()
              void send(last.how, secondText)
            },
            keep: () => {
              last.actor.send({ type: 'keep-first' })
              forgetLast()
            },
          }
        : undefined,
    voice: isVoice(voice) ? voice : 'higher',
    onVoice: setVoice,
    speakers,
    speaker,
    onSpeaker: setSpeaker,
    hasSpoken: now.said.some((one) => one.by === 'you' && one.how === 'said'),
    onDrop: drop,
    act: stage.act,
    review: { ...stage.review, signIt: () => {} },
    language,
    words,
    signing,
  }
  const quick: Quick = { onOneMoment: isFree ? () => void send(leads, words.oneMomentText) : undefined, onType: isFree && !read && typed === undefined ? () => setTyped('') : undefined }

  return {
    stage,
    answer,
    quick,
    send,
    /** Nothing's being signed, read, typed or said, and they haven't answered yet. */
    isUnanswered: isFree && !read && typed === undefined && !now.said.some(({ by }) => by === 'you'),
    forgetSent: () => setSent(undefined),
  }
}
