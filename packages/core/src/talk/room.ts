// How loud it is around them, and whether what's heard is our own voice coming back.
import type { Hearing } from '../hearing/ear.ts'
import { HEAR, LEVEL } from '../hearing/numbers.ts'
import { TALK, VOICE } from './numbers.ts'
import type { State } from './state.ts'

const RAW_KEPT = 600

export type Room = ReturnType<typeof newRoom>
export function newRoom(talk: State) {
  const { call, link, tell } = talk
  /** In a call your own voice never comes back. Through a link their own microphones hear it too, wherever it came out. */
  const comesBack = !call || Boolean(link)
  /** The last moments of the microphone with nothing taken out of it. */
  const raw: { at: number; level: number }[] = [],
    /** What began while the voice said something can be the voice itself. */
    mixed = new Map<string, string>()
  let echo:
      | {
          words: string
          until: number
          /** It has left the room. */ left: number
          /** How loud the room was before it. */ room: number | undefined
        }
      | undefined,
    /** When a voice began, and when words came. */
    voiceAt = -Infinity,
    wordsAt = performance.now(),
    loud: { at: number; is: boolean }[] = []

  const rawLately = (ms: number = VOICE.roomMs) =>
    raw.filter(({ at }) => at >= performance.now() - ms).map(({ level }) => level)
  /** Our own voice comes back at once. What begins later, after somebody has made a sound, is them: they often repeat a thing to be sure of it. */
  const isEcho = () => {
    const at = performance.now()
    if (!echo || at >= echo.until) return false
    const { left, room } = echo,
      isSomebody =
        voiceAt >= left ||
        (room !== undefined && raw.some((one) => one.at >= left && one.level > room + VOICE.louderBy))
    return at < left + (talk.ear?.lateMs || HEAR.lateMs) || !isSomebody
  }

  return {
    /** Somebody's voice began. */
    voiceBegan() {
      voiceAt = performance.now()
    },
    /** Words came, or they say themselves that it isn't too loud. */
    isUnderstood() {
      wordsAt = performance.now()
    },
    /** What the voice said, when this can be the voice itself. That's decided when it begins. */
    oursIn({ id, isFinal }: Hearing) {
      if (!mixed.has(id)) mixed.set(id, isEcho() ? echo!.words : '')
      const ours = mixed.get(id)
      if (isFinal) mixed.delete(id)
      return ours
    },
    /** The voice is about to say something, so how loud the room is without it is looked at now. */
    beforeVoice() {
      const quiet = rawLately(),
        room = quiet.length ? quiet.reduce((sum, one) => sum + one, 0) / quiet.length : undefined
      let began = 0
      return {
        begins(words: string) {
          began = performance.now()
          if (comesBack) echo = { words, until: Infinity, left: Infinity, room }
        },
        /** `words`: all it may have said. Comes back with whether it didn't come out of the speaker, as far as the microphone can tell. */
        ends(words: string) {
          const long = performance.now() - began,
            during = rawLately(long).toSorted((a, b) => a - b)
          if (comesBack)
            echo = {
              words,
              until: performance.now() + VOICE.echoMs,
              left: performance.now() + VOICE.leavesMs,
              room,
            }
          // Its loudest moments, held against the room before it.
          const loudest = during[Math.floor(during.length * 0.85)]
          return (
            long > VOICE.leastMs &&
            room !== undefined &&
            room < VOICE.tooLoudToTell &&
            loudest !== undefined &&
            loudest < room + VOICE.louderBy
          )
        },
      }
    },
    /** One look at how loud it is. */
    look(at: number) {
      const its = talk.mic?.rawLevel()
      if (its !== undefined) {
        raw.push({ at, level: its })
        if (raw.length > RAW_KEPT) raw.shift()
      }
      // A cup that falls isn't a loud room. Most of the last moments have to be loud, and nothing was understood in them.
      loud.push({ at, is: talk.isTheirVoice || (talk.mic?.level() ?? 0) > TALK.noise })
      if (talk.saying || talk.now.deaf) loud = []
      loud = loud.filter((one) => at - one.at < TALK.hardAfterMs)
      const isFull = loud.length * LEVEL.lookEveryMs > TALK.hardAfterMs * TALK.mostly
      if (
        isFull &&
        !talk.now.hard &&
        at - wordsAt > TALK.hardAfterMs &&
        loud.filter((one) => one.is).length > loud.length * TALK.mostly
      ) {
        loud = []
        tell({ hard: 'noise' })
      }
    },
  }
}
