import { useSelector } from '@xstate/react'
import { useEffect, useEffectEvent } from 'react'
import { type Sample, type SampleId, sampleAfter, sampleClip } from '@app/core/constants/samples'
import type { Plan } from '@app/core/doing/contract'
import type { Front } from '@app/core/front/contract'
import type { Written } from '@app/core/mine/languages'
import { type Correction, withWord } from '@app/core/mine/words'
import { reportMisread } from '@app/core/signing/api'
import type { MisreadReport } from '@app/core/signing/contract'
import { type Into, letGo, type SentenceActor } from '@app/core/signing/sentence'
import type { Read } from '@app/core/signing/turn'
import { sentenceView, stageView } from '../signing/view'
import { type InCall, type OnCommand, useDesk } from './use-desk'
import { keepNow, WRITE_IN } from './use-kept'
import { changeMine } from './use-mine'

export type Put = { actor: SentenceActor; /** As it stands there, in whichever language that is. */ text: string }

type StageWiring = {
  /** Our server's address, for the Mac app. */
  base?: string
  deviceId?: string
  /** What they're answering, asked for once the signing is read. */
  front?: () => Front | undefined
  /** They ended it with the key that does things. */
  wantsDone?: () => boolean
  /** The examples that go with it. */
  samples?: readonly Sample[]
  /** They're in a call, and this is their answer. */
  call?: InCall
  /** How it should sound, as they last chose it: one of ours, or the id of their own. */
  level: string
  onLevel: (level: string) => void
  onCommand?: OnCommand
  /** Something else asked for these words. True if it took them. */
  onAsked?: (read: Read) => boolean
  namesOnScreen?: () => readonly string[]
  canRun?: readonly string[]
  /** They have read where their video goes. Until then the camera stays off. */
  mayFilm: boolean
  onAskFirst: () => void
  /** Something else has the screen, so the space bar must not start the camera. */
  isPaused?: boolean
  /** The next turn is starting, so this sentence takes its place in the text. */
  onPut: (put: Put) => void
}

/** Nobody has read a sentence this fast. */
const TOO_SOON_MS = 1_500

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('input, textarea, select, button, a, [contenteditable]') !== null

/** One turn and the sentence it leaves behind, wired to everything the screen can show and do. */
export function useStage({ base, deviceId, front, samples, wantsDone, call, level, onLevel, mayFilm, onAskFirst, isPaused = false, onPut, onCommand, onAsked, namesOnScreen, canRun }: StageWiring) {
  const { turn, sentence, setSentence, write, writeTyped, sights, connectAhead } = useDesk({ level, base, front, wantsDone, call, onCommand, onAsked, namesOnScreen, canRun })
  const turnNow = useSelector(turn, (snapshot) => snapshot)
  const sentenceNow = useSelector(sentence, (snapshot) => snapshot)
  const isResting = turnNow.matches('rest')
  const view = stageView(turnNow)
  const signed = sentenceNow?.context.read
  const isFilmed = signed?.source.kind === 'camera' || signed?.source.kind === 'file'
  const read = sentenceNow && {
    id: sentenceNow.context.read.id,
    view: sentenceView(sentenceNow),
    shot: isFilmed && signed ? { clip: signed.clip, mirrored: signed.mirrored } : undefined,
  }

  /** The turn ended by itself a moment ago, so this press was still meant to stop it. */
  const isLateStop = () => {
    const at = sentenceNow?.context.read.unaskedAt
    return at !== undefined && performance.now() - at < TOO_SOON_MS
  }
  const drop = () => {
    letGo(sentence)
    setSentence(undefined)
  }
  /** Their own words stay. An example's don't: they were never theirs. */
  const makeRoom = (into?: Into) => {
    if (!sentence || !read) return
    if (read.view.by === 'sample') return drop()
    sentence.send({ type: 'put', how: 'landed', into })
    onPut({ actor: sentence, text: read.view.out })
    setSentence(undefined)
  }
  /** Another one is coming. What they asked, or had done for them, was said to us: it never becomes part of their text. */
  const putAway = () => (read?.view.task ? drop() : makeRoom())
  const film = (takeOver = false) => turn.send({ type: 'start', source: { kind: 'camera', deviceId }, takeOver })
  const sign = (takeOver = false) => {
    if (!mayFilm) return onAskFirst()
    putAway()
    film(takeOver)
  }
  const playSample = (id: SampleId) => {
    putAway()
    turn.send({ type: 'start', source: { kind: 'sample', id, url: sampleClip(id) } })
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && !isResting) turn.send({ type: 'cancel' })
    // With Option or Shift it's the Mac app's key, not ours.
    if (event.code !== 'Space' || event.repeat || event.altKey || event.shiftKey || event.metaKey || event.ctrlKey || isTyping(event.target)) return
    if (view.phase === 'signing' && view.by === 'camera') turn.send({ type: 'stop' })
    else if (isResting && !sentence && !isPaused) sign()
    else return
    event.preventDefault()
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    addEventListener('keydown', listen)
    return () => removeEventListener('keydown', listen)
  }, [])

  return {
    view,
    read,
    /** The sentence itself, for whoever goes on holding it after it's been put somewhere. */
    sentence,
    sights,
    isResting,
    isLateStop,
    connectAhead,
    drop,
    /** Puts away what went wrong. */
    close: () => turn.send({ type: 'close' }),
    /** Their words are where they belong. It goes on being checked, in case the second reading says something else. */
    putIn: makeRoom,
    /** They went as a film, so there's nothing in that app to change or take out later. */
    sentAsFilm: (into?: Into) => {
      sentence?.send({ type: 'put', how: into ? 'landed' : 'copied', into })
      drop()
    },
    /** They took the words out again, so the sentence is back on the desk. */
    takeBack: ({ actor }: Put) => {
      actor.send({ type: 'undo' })
      setSentence(actor)
    },
    /** Straight to the camera, for the press that also says "I've read this". */
    signNow: () => {
      putAway()
      film()
    },
    /** To say something about what's on the sheet, which stays as it is. */
    signBeside: ({ mayNow = mayFilm, takeOver = false } = {}) => (mayNow ? film(takeOver) : onAskFirst()),
    playSample,
    /** What looked like a command were their words. */
    write,
    /** Everything on the sheet, to whoever they're answering. A signed sentence goes on being checked beside it. */
    sendIt: (all: string) => (sentence ? sentence.send({ type: 'send-it', words: all }) : writeTyped(all, 'send')),
    /** What they typed is something to do. */
    askFor: (typed: string) => writeTyped(typed, 'do'),
    readFile: (clip: Blob, mirrored = false) => {
      putAway()
      turn.send({ type: 'read-file', clip, mirrored })
    },
    act: {
      near: () => {
        if (mayFilm) connectAhead()
      },
      sign: () => {
        if (!isLateStop()) sign()
      },
      signHere: () => sign(true),
      signAgain: () => {
        if (!mayFilm) return onAskFirst()
        drop()
        film()
      },
      another: () => playSample(sampleAfter(read?.view.sample ?? '', samples)),
      stop: () => turn.send({ type: 'stop' }),
      cancel: () => turn.send({ type: 'cancel' }),
      undo: () => turn.send({ type: 'undo' }),
      // There's no clip yet when an example didn't come, so it's fetched and played again.
      retry: () => (view.trouble === 'film-lost' && view.sample ? playSample(view.sample) : turn.send({ type: 'retry' })),
      doIt: () => sentence?.send({ type: 'do-it' }),
    },
    review: {
      show: (which: string) => {
        onLevel(which)
        sentence?.send({ type: 'show', which })
      },
      writeIn: (to: Written) => {
        keepNow('device', WRITE_IN, to === 'en' ? '' : to)
        sentence?.send({ type: 'write-in', to })
      },
      translateAgain: () => sentence?.send({ type: 'translate-again' }),
      openShortcut: () => sentence?.send({ type: 'open-shortcut' }),
      teach: ({ now, was }: Correction) => changeMine(({ words }) => ({ words: withWord(words, now, was) })),
      reportMisread: (pieces: MisreadReport['pieces']) => reportMisread({ pieces, base }),
      edit: (text: string) => sentence?.send({ type: 'edit', text }),
      revert: () => sentence?.send({ type: 'revert' }),
      pickSecond: () => sentence?.send({ type: 'pick-second' }),
      keepFirst: () => sentence?.send({ type: 'keep-first' }),
      checkAgain: () => sentence?.send({ type: 'check-again' }),
      writeInstead: () => sentence?.send({ type: 'write-instead' }),
      changePlan: (plan: Plan, at?: number) => sentence?.send({ type: 'change-plan', plan, at }),
      answer: (answer: string) => sentence?.send({ type: 'answer', answer }),
      done: (did: string) => sentence?.send({ type: 'done', did }),
      lookAgain: () => sentence?.send({ type: 'look-again' }),
      lookOnTheWeb: () => sentence?.send({ type: 'look-on-the-web' }),
      askAgain: () => sentence?.send({ type: 'ask-again' }),
      copied: () => sentence?.send({ type: 'put', how: 'copied' }),
    },
  }
}
