// Is this their door? The model gives 1,024 numbers for each moment, and two sounds that are alike have numbers that point the same way.
// So whatever they teach it is known by comparing, whatever it is. A knock, a bell and a baby are known a little without that.
import { HOME, LESSON } from './numbers.ts'
import { musicIn, namedIn, singingIn, type Named } from './sounds.ts'

export type Usual = 'knock' | 'bell' | 'baby'
/** Which numbers of the model they are: knock, doorbell and ding-dong, a baby. */
const NUMBERS: Record<Usual, readonly number[]> = { knock: [353], bell: [349, 350], baby: [20] }
const TALK = 0
/** What one moment sounded like. `print` is as long as one, so comparing is only multiplying. */
export type SoundLook = {
  at: number
  decibels: number
  usual: Record<Usual, number>
  talk: number
  music: number
  sings: number
  /** Any other sound it's likely to be. */ named?: Named | undefined
  print: Float32Array
}
export const lookOf = (
  at: number,
  decibels: number,
  scores: ArrayLike<number>,
  inside: ArrayLike<number>,
): SoundLook => {
  const print = Float32Array.from(inside),
    long = Math.hypot(...print) || 1,
    sure = (usual: Usual) => Math.max(...NUMBERS[usual].map((one) => scores[one] ?? 0))
  return {
    at,
    decibels,
    usual: { knock: sure('knock'), bell: sure('bell'), baby: sure('baby') },
    talk: scores[TALK] ?? 0,
    music: musicIn(scores),
    sings: singingIn(scores),
    named: namedIn(scores),
    print: print.map((one) => one / long),
  }
}

/** `prints`: what they taught. `later`: what they said yes to when it was heard. `not`: what it was taken for and wasn't. */
export type KnownSound = {
  usual?: Usual | undefined
  prints: Float32Array[]
  later: Float32Array[]
  not: Float32Array[]
}

const alike = (a: Float32Array, b: Float32Array) => {
  let sum = 0
  for (let i = 0; i < a.length; i += 1) sum += a[i]! * b[i]!
  return sum
}
const nearest = (all: readonly Float32Array[], print: Float32Array) =>
  all.reduce((best, one) => Math.max(best, alike(one, print)), 0)

/** How sure it is, or nothing. `before` is the moment just before this one. */
export function isIt(
  { usual, prints, later, not }: KnownSound,
  look: SoundLook,
  before?: SoundLook,
): number | undefined {
  const near = nearest([...prints, ...later], look.print),
    is = usual ? look.usual[usual] : 0,
    wasnt = nearest(not, look.print)
  if (wasnt > Math.max(near, near ? HOME.wasnt : HOME.wasntAlone)) return undefined
  const enough =
    look.talk > HOME.talks ? Math.max(HOME.alikeInTalk, HOME.alike[usual ?? 'own']) : HOME.alike[usual ?? 'own']
  if (near >= enough) return near
  if (!usual) return undefined
  if (is >= HOME.usual[usual] && (usual !== 'baby' || (before?.usual.baby ?? 0) >= HOME.usual.baby)) return is
  return usual !== 'baby' && near >= HOME.bothAlike && is >= HOME.bothUsual ? near : undefined
}

/** What one sound was like, from its beginning to its end. */
export const withMoment = (all: readonly Float32Array[], print: Float32Array) =>
  all.length >= HOME.mostOfOne || nearest(all, print) > HOME.another ? all : [...all, print]

/** They pressed yes, or "It wasn't". */
export function learned<K extends KnownSound>(sound: K, prints: readonly Float32Array[], wasIt: boolean): K {
  return wasIt
    ? { ...sound, later: [...sound.later, ...prints].slice(-HOME.mostLater) }
    : { ...sound, not: [...sound.not, ...prints].slice(-HOME.mostNot) }
}

/** `talking`: that was a voice. `unlike`: it sounds different from the ones before. */
export type LessonNow = {
  count: number
  is: 'waits' | 'hears' | 'heard' | 'talking' | 'unlike' | 'done'
  prints: Float32Array[]
}
/** They make the sound, and make it again. It takes three that are alike, however many it needs. */
export function newLesson(usual?: Usual) {
  const times: SoundLook[][] = []
  let one: SoundLook[] = [],
    quiet = 0,
    room = Infinity,
    now: LessonNow = { count: 0, is: 'waits', prints: [] }
  const same = (a: SoundLook[], b: SoundLook[]) => a.some((x) => b.some((y) => alike(x.print, y.print) >= LESSON.same))
  function ends() {
    const its = one.toSorted((a, b) => b.decibels - a.decibels)
    one = []
    quiet = 0
    // A knock beside a voice is still a knock.
    const right = usual ? its.filter((look) => look.usual[usual] >= HOME.teaches) : [],
      best = (right.length ? right : its).slice(0, LESSON.compares)
    if (!right.length && its.filter(({ talk }) => talk >= 0.5).length > its.length / 2) {
      now = { ...now, is: 'talking' }
      return
    }
    times.push(best)
    // The biggest heap of ones that belong together.
    const heap = times
      .map((mine) => times.filter((other) => other === mine || same(mine, other)))
      .toSorted((a, b) => b.length - a.length)[0]!
    const count = Math.min(heap.length, LESSON.times)
    now = {
      count,
      is:
        count >= LESSON.times ? 'done' : heap.includes(best) && (count > 1 || times.length === 1) ? 'heard' : 'unlike',
      prints: heap
        .slice(-LESSON.times)
        .flatMap((looks) => looks.slice(0, LESSON.keeps).map(({ print }) => print))
        .slice(0, HOME.mostTaught),
    }
  }
  return {
    get now() {
      return now
    },
    /** Each moment, also the quiet ones: they say how loud the room is. */
    hear(look: SoundLook): LessonNow {
      if (now.is === 'done') return now
      room = Math.min(room, look.decibels)
      const isLoud = look.decibels > room + LESSON.over
      if (isLoud) {
        one.push(look)
        quiet = 0
        now = { ...now, is: 'hears' }
      } else if (one.length) quiet += 1
      if (one.length && (quiet >= LESSON.endsAfter || one.length >= LESSON.longest)) ends()
      return now
    },
  }
}
