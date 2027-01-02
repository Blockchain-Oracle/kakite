// Who gets what you sign in the talk that's on. It's the people's, and your key makes the next one only for Kakite. What decides is core/talk/who-gets-it.ts. Here it's told what happens.
import { newStore } from '@kakite/core/store'
import { getsAfter, PEOPLE_GET_IT, type Gets, type Happens } from '@kakite/core/talk/who-gets-it'
import type { Talk } from '@kakite/core/talk/talk'
import type { Engine } from './engine.ts'

/** Whatever shows the talk takes the question, and comes back when its answer stands there. */
type Asks = (words: string) => Promise<unknown> | undefined

export function newWhoGets(engine: Engine) {
  const gets = newStore<Gets>(PEOPLE_GET_IT)
  let asks: Asks | undefined
  const happens = (it: Happens) => gets.set(getsAfter(gets.now(), it))
  /** The talk that's on here. Only there is anybody who could get it by mistake. */
  const isOn = () => {
    const { talk } = engine.room.here.now()
    return talk && talk.now.phase !== 'over' ? talk : undefined
  }

  /** Your key, or "Ask Kakite": one question, and nobody else hears it. Once more is "Not now". */
  function key() {
    const talk = isOn()
    if (!talk) return
    const { to, ...was } = gets.now()
    if (to === 'kakite' && 'at' in was && was.at !== 'asks') return notNow()
    const hands = engine.hands.here.now()?.hands,
      words = to === 'people' ? talk.unsaid() : undefined
    happens({
      is: 'key',
      isOff: !hands,
      isBusy: Boolean(words ?? (hands && (hands.now.turn.begun || hands.now.isReading))),
      words,
    })
    // Nobody signs without a camera. Whoever can't, types.
    if (gets.now().to === 'kakite' && !hands && !engine.hands.turn(true)) happens({ is: 'types' })
  }
  let isAsking = false
  async function ask(words: string) {
    happens({ is: 'asks', words })
    isAsking = true
    try {
      await asks?.(words)
    } finally {
      isAsking = false
      const now = gets.now()
      happens({ is: 'answered' })
      if (now.to === 'kakite' && now.wasOff) engine.hands.turn(false)
    }
  }
  /** "Not now". If your camera only went on for this, it goes off again. */
  function notNow() {
    const was = gets.now()
    happens({ is: 'not now' })
    if (gets.now().to === 'people' && (was.to === 'people' ? was.waits : was.wasOff)) engine.hands.turn(false)
  }

  return {
    gets,
    isOn,
    key,
    ask,
    notNow,
    happens,
    /** What your hands said, for a talk. In every other one it's the people's, as long as it has no key of its own. */
    takesOf: (talk: Talk) => (words: string, from?: number, to?: number) => {
      if (talk !== isOn()) return talk.signed(words, from, to)
      const { to: whose } = gets.now()
      if (whose === 'people') return talk.signed(words, from, to)
      if (!words.trim()) return
      if (whose === 'nobody') happens({ is: 'read', words })
      else void ask(words)
    },
    /** Your hands are down, and what they said was read. If that was nothing, it waits again. */
    settles() {
      if (!isAsking) happens({ is: 'nothing' })
    },
    /** "To Daniel", or "Only to Kakite": what nobody has heard yet. */
    is(whose: 'theirs' | 'only me') {
      const now = gets.now(),
        words = now.to === 'nobody' ? now.words : undefined
      happens({ is: whose })
      if (!words) return
      if (whose === 'theirs') isOn()?.tell(words)
      else void ask(words)
    },
    /** In the one place where the talk is shown. */
    asksIn(how: Asks) {
      asks = how
      return () => {
        if (asks === how) asks = undefined
      }
    },
    /** A new talk, or none any more. */
    begins: () => gets.set(PEOPLE_GET_IT),
  }
}
