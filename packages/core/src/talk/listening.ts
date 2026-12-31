// The microphone of a talk: it's opened, looked for again when it goes, and closed when nobody has said anything for minutes.
import { asFault, Fault } from '../faults.ts'
import { openMic } from '../hearing/mic.ts'
import { LEVEL } from '../hearing/numbers.ts'
import { newAgain } from './again.ts'
import { TALK } from './numbers.ts'
import type { People } from './people.ts'
import type { Room } from './room.ts'
import type { State } from './state.ts'
import type { TheirWords } from './their-words.ts'

/** Switched off, only they can change that. */
const canComeBack = (why: Fault | undefined) => why?.code.startsWith('mic-') && why.code !== 'mic-off'

type Needs = {
  room: Room
  people: People
  theirWords: TheirWords
  /** Nobody came back after it had stopped listening. */ end: () => void
}
export function newListening(talk: State, { room, people, theirWords, end }: Needs) {
  const { call, link, tell, isOver } = talk,
    { openEar, endDraft } = theirWords
  let stopsWaiting: (() => void) | undefined,
    beat: ReturnType<typeof setInterval> | undefined,
    endsLater: ReturnType<typeof setTimeout> | undefined,
    /** Which opening of it counts. One from before that comes later is closed again. */
    round = 0

  /* ---------- it's looked at, over and over ---------- */

  function look() {
    if (link) {
      if (!link.isAnybody()) talk.livelyAt = performance.now()
      return isQuiet(performance.now())
    }
    const at = performance.now()
    room.look(at)
    isQuiet(at)
  }
  function isQuiet(at: number) {
    if (at - talk.livelyAt > TALK.restsAfterMs) rest()
  }
  /** Listening isn't free, and somebody may have walked away. Their words don't lie there for ever either. */
  function rest() {
    if (talk.now.phase !== 'going') return
    lets()
    tell({ phase: 'rests', deaf: undefined, hard: undefined })
    endsLater = setTimeout(end, TALK.endsAfterMs)
  }
  /** The microphone, and everything that waits for it. */
  function lets() {
    round += 1
    clearInterval(beat)
    beat = undefined
    looksForMic.stop()
    stopsWaiting?.()
    stopsWaiting = undefined
    talk.ear?.close()
    talk.ear = undefined
    talk.isTheirVoice = false
    endDraft()
    talk.mic?.close()
    talk.mic = undefined
  }

  /* ---------- it goes, and comes back ---------- */

  /** It comes back by itself, so nobody has to press anything in the middle of a talk. */
  const looksForMic = newAgain(TALK.micAgainMs, () => void open(true)),
    pluggedIn = () => {
      if (canComeBack(talk.now.deaf)) looksForMic.now()
    }
  function lostMic(why: Fault) {
    tell({ deaf: why })
    // A call has its own way of coming back.
    if (canComeBack(why) && (!call || link)) looksForMic.lost()
  }
  if (typeof navigator !== 'undefined') navigator.mediaDevices?.addEventListener('devicechange', pluggedIn)

  /** `isAgain`: it's looked for behind their backs, so nothing on the screen moves before it's there. */
  async function open(isAgain = false) {
    const mine = ++round
    clearTimeout(endsLater)
    if (!isAgain) {
      tell({ phase: 'opening', deaf: undefined })
      talk.livelyAt = performance.now()
    }
    // How loud a call is says nothing, and it has its own end.
    if (!call || link) beat ??= setInterval(look, LEVEL.lookEveryMs)
    try {
      const its = await (call?.opens ?? openMic)()
      if (mine !== round || isOver()) return its.close()
      stopsWaiting?.()
      talk.mic?.close()
      talk.mic = its
      stopsWaiting = its.gone(() => {
        talk.ear?.close()
        talk.ear = undefined
        endDraft()
        lostMic(new Fault('mic-gone'))
      })
      looksForMic.found()
      tell({ deaf: undefined })
      people.hear(its)
      openEar()
    } catch (error) {
      if (mine === round && !isOver()) lostMic(asFault(error))
    }
    // Without a microphone you can still sign and type, and they can type back.
    if (mine === round && !isOver()) tell({ phase: 'going' })
  }

  return {
    open: () => void open(),
    rest,
    /** Nothing is heard any more, and nothing looks for a microphone. */
    close() {
      if (typeof navigator !== 'undefined') navigator.mediaDevices?.removeEventListener('devicechange', pluggedIn)
      looksForMic.stop()
      round += 1
      clearInterval(beat)
      clearTimeout(endsLater)
      stopsWaiting?.()
      talk.ear?.close()
      talk.isTheirVoice = false
    },
  }
}
