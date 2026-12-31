// One turn of signing, from the camera going on to the words. It has no screen: whoever shows it listens to `now`.
//
// Two things happen at once. Each sentence is read live, over the line. And everything is filmed here, on the device.
// Whatever the line didn't bring is cut out of the film, and `rest` hands it over to be kept and read from there.
import { asFault, Fault, type FaultCode } from '../faults.ts'
import type { Signer } from '../ways.ts'
import { openCamera, type Camera } from './camera.ts'
import { couldBeYou, frameFor, hideFor, sameAs, type Face } from './cut.ts'
import { startFilm, type Clip, type Film } from './film.ts'
import { lookAt } from './hands.ts'
import { openLine, type Line } from './line.ts'
import {
  DESK_IDLE,
  FINDER_LATE_MS,
  IN_A_TALK,
  LEFT_MS,
  LONGEST_FILM_S,
  NOBODY_THERE_MS,
  RAISED,
  SECONDS_AHEAD,
  TWO_PEOPLE_FOR_MS,
} from './numbers.ts'
import { openPicture, type Picture } from './picture.ts'
import type { LineServer } from './place.ts'
import { watchForRaised } from './raised.ts'
import { openSent } from './sent.ts'
import { isSlow } from './speed.ts'
import { areUp, watchSigning, type Help, type Look, type Side } from './watching.ts'
import { watchWhich } from './which-hand.ts'

export type Phase =
  /** The camera is coming on. */
  | 'opening'
  | 'watching'
  | 'reading'
  | 'read'
  /** It was looked at, and there was no signing in it. */
  | 'nothing'
  /** They stopped it. It can be taken back for a few seconds. */
  | 'stopped'
  /** The line didn't bring all of it. The rest is on film: see `rest`. */
  | 'film'
  /** It never started. */
  | 'failed'
export type TurnNow = {
  phase: Phase
  /** What's been read so far, in the order it was signed. */
  words: string
  /** What's sent, as it's sent. When the camera is off it keeps the last picture. With two people it's all the camera sees. */
  picture?: HTMLCanvasElement | HTMLVideoElement
  /** The same, for somebody who sees them from somewhere else. It's cut, so nobody beside them is in it. */
  track?: MediaStreamTrack | undefined
  help?: Help | 'two'
  /** Only established locally after a usable person and light were both seen. */
  framed?: boolean
  /** Hands are up right now. */
  signing: boolean
  /** It isn't looking for hands, or not yet, so they say themselves when they've finished. */
  blind: boolean
  /** Both live places are taken by other people. */
  busy: boolean
  /** The internet holds the picture back. */
  weak: boolean
  /** Only so many seconds are left, and then it has to be read. */
  lastMinute: boolean
  /** They picked their phone, and it isn't there. This is another camera. */
  instead: boolean
  fault?: Fault
}
export type Turn = ReturnType<typeof newTurn>

type Sentence = {
  from: number
  to?: number
  words?: string
  /** The film of this one, and of those after it that belong to it. */ clip?: Promise<Clip>
  live?: { end: (to: number) => void; words: Promise<string> }
}
/** From one time the camera went on until it went off. "I wasn't done" starts another. */
type Part = { film: Film; sentences: Sentence[] }
/** One thing somebody said: from their hands coming up until they came down. */
export type Said = {
  /** When their hands went up for it, and when they came down. */ from: number
  to: number
  /** Nothing, when the line didn't bring all of it. Then `rest` has it. */ words: Promise<string | undefined>
  film: () => Promise<Clip>
  rest: () => Promise<(string | Clip)[]>
  moves: readonly number[]
}

const OUT_OF_HOURS: FaultCode[] = ['your-day-used', 'hours-used', 'stopped']
const TRY_LINE_AGAIN_MS = 4_000,
  MOST_LINE_TRIES = 4
const USUAL = {
  framed: false,
  signing: false,
  blind: false,
  busy: false,
  weak: false,
  lastMinute: false,
  instead: false,
}
const together = (words: (string | undefined)[]) => words.filter(Boolean).join(' ')

/**
 * Nothing happens until `begin`. `hand` is the one they sign with. `waits` when they may not sign at all: there are only two live places for
 * everybody, so none is taken before their hands come up. What they sign until it's there is played to it a little later.
 * `staysFor`: how long the place is kept when the words are there, because the answer will be signed. `isWatching`: they're looking at the signer, so
 * nobody minds how long their hands stay down.
 * `raised`: one hand held up over their head. Nothing, when that means nothing right now.
 * `each`: a talk or the desk. `starting` fixes the destination of this sentence. The camera stays on when the hands come down, what they said is handed over, and the next thing can begin right away.
 */
type Options = {
  server: LineServer
  signer: Signer
  camera?: string | undefined
  hand?: Side | undefined
  waits?: boolean
  firstVisit?: boolean
  atDesk?: boolean
  staysFor?: () => number
  isWatching?: () => boolean
  starting?: () => void | Promise<boolean>
  each?: ((said: Said, cancelled: boolean) => void) | undefined
  raised?: () => (() => void) | undefined
}
export function newTurn({
  server,
  signer,
  camera: wanted,
  hand = 'right',
  waits = false,
  firstVisit = false,
  atDesk = false,
  staysFor = () => 0,
  isWatching = () => false,
  starting,
  each,
  raised,
}: Options) {
  const parts: Part[] = []
  let now: TurnNow = { phase: 'opening', words: '', ...USUAL }
  const listeners = new Set<() => void>()
  const set = (change: Partial<TurnNow>) => {
    now = { ...now, ...change }
    for (const heard of listeners) heard()
  }
  /** How much the hands moved, look by look: the shape of what was signed. */
  const moves: number[] = []
  const which = watchWhich(hand === 'left')
  let closeAll: ((discard?: boolean) => void) | undefined,
    round = 0,
    pick: ((side: Side) => void) | undefined
  // The camera may already be closed while the last buffered sign is
  // still waiting for a line. Discard must also cancel that playback.
  const finishing = new Set<() => void>()
  let cancelSentence: (() => void) | undefined
  /** Something is being signed, or could be. */
  const isBusy = () => now.signing || now.blind
  const wordsNow = () => together(parts.flatMap((one) => one.sentences.map(({ words }) => words)))

  /** The camera was unplugged, or another app took it. What was signed until now is read. */
  const unplugged = () => void done(new Fault('camera-lost'))
  const hidden = () => {
    if (document.hidden) void done()
  }

  async function begin() {
    const mine = ++round,
      isOver = () => mine !== round
    set({
      phase: 'opening',
      help: undefined,
      fault: undefined,
      picture: undefined,
      track: undefined,
      ...USUAL,
      weak: isSlow(),
    })
    let camera: Camera | undefined, picture: Picture | undefined
    try {
      camera = await openCamera(wanted)
      if (isOver()) return camera.close()
      if (atDesk && each && document.hidden) {
        camera.close()
        set({ phase: 'nothing' })
        return
      }
      picture = await openPicture(camera.track, { turned: hand === 'left' })
      if (isOver() || (atDesk && each && document.hidden)) {
        picture.close()
        camera.close()
        if (!isOver()) set({ phase: 'nothing' })
        return
      }
      watch(camera, picture)
    } catch (error) {
      camera?.close()
      if (!isOver()) {
        round++
        set(parts.length ? { phase: 'stopped', fault: asFault(error) } : { phase: 'failed', fault: asFault(error) })
      }
    }
  }

  function watch(camera: Camera, picture: Picture) {
    const desk = Boolean(each && atDesk)
    // Practice never needs idle video. Both framing and the pre-roll stay local.
    const handsOnly = desk || firstVisit
    const sent = openSent(picture, handsOnly)
    if (firstVisit) sent.from(Infinity)
    let mine: Part = { film: startFilm(picture.track), sentences: [] },
      filmedFrom = performance.now()
    parts.push(mine)
    let line: Line | undefined,
      tries = 0,
      again: ReturnType<typeof setTimeout> | undefined,
      over = false
    const last = () => mine.sentences.at(-1)

    let calls = 0
    const callLine = () => {
      tries++
      if (calls++) sent.again()
      line = openLine({
        server,
        signer,
        sent,
        isAnswered: staysFor() > 0,
        ready: () => {
          tries = 0
          if (now.busy) set({ busy: false })
        },
        left: (seconds) => {
          set({ lastMinute: seconds < SECONDS_AHEAD })
          if (seconds < 1) void done()
        },
        slow: (weak) => {
          if (weak !== now.weak) set({ weak })
        },
        lost: ({ code }) => {
          line = undefined
          if (over) return
          // For the film too. Going on would only waste what they sign.
          if (OUT_OF_HOURS.includes(code)) return void done(new Fault(code))
          if (code === 'places-taken') set({ busy: true })
          // Already on film. A retry while idle would have neither hands
          // nor a sentence to read. The next sign opens a fresh line.
          if (desk) return
          if (tries >= MOST_LINE_TRIES) {
            if (!each) return
            tries = 0
            again = setTimeout(callLine, IN_A_TALK.lineAgainMs)
            return
          }
          again = setTimeout(callLine, TRY_LINE_AGAIN_MS)
        },
      })
    }
    let isCalled = !waits && !firstVisit
    if (isCalled) callLine()

    // A desk camera can stay open while the line belongs to someone else.
    // Wait for the final transcript, unless another sentence already needs it.
    let pending: Promise<unknown> | undefined
    const releaseAfter = (read: Promise<unknown>) => {
      if (!desk) return
      pending = read
      const release = () => {
        if (over || pending !== read || last()) return
        pending = undefined
        clearTimeout(again)
        line?.close(staysFor())
        line = undefined
        isCalled = false
        tries = calls = 0
        sent.again()
      }
      void read.then(release, release)
    }
    const connect = (sentence: Sentence) => {
      if (!isCalled) {
        isCalled = true
        callLine()
      }
      const { from } = sentence
      sent.signing(from)
      // No line at all: it's in the film.
      if (!line) return
      sentence.live = line.sentence(from)
      sentence.live.words.then(
        (words) => {
          sentence.words = words
          set({ words: wordsNow() })
        },
        () => {},
      )
    }
    // On the Mac we must know this is not a secure field before sending
    // even the first frame. Keep pre-roll locally until the answer arrives.
    let permission: void | Promise<boolean>
    const open = (from: number) => {
      if (!last()) permission = starting?.()
      const sentence: Sentence = { from }
      mine.sentences.push(sentence)
      if (!permission) return connect(sentence)
      void permission.then((ok) => {
        if (ok && !over && last() === sentence && sentence.to === undefined) connect(sentence)
      })
    }
    const shut = (to: number) => {
      const sentence = last()
      if (sentence && sentence.to === undefined) {
        sentence.to = to
        sent.still(to)
        sentence.live?.end(to)
      }
    }

    /** Nobody signed in it after all. It must not be read: somebody who stands still comes back as a whole sentence they never signed. */
    const drop = () => {
      const sentence = last(),
        at = performance.now()
      if (!sentence || sentence.to !== undefined) return
      mine.sentences.pop()
      sent.still(at)
      sentence.live?.end(at)
      if (!last() && desk) {
        moves.length = 0
        set({ signing: false, words: '' })
        releaseAfter(Promise.allSettled([pending, sentence.live?.words]))
      }
    }

    /** In a talk: what they said goes on its way, with the film of it. What comes next is on a new one. */
    const nextFilm = () => {
      const was = mine
      mine = { film: startFilm(picture.track), sentences: [] }
      filmedFrom = performance.now()
      parts.push(mine)
      was.film.stop()
      parts.splice(parts.indexOf(was), 1)
      return was
    }
    const handOver = (cancelled = false) => {
      const was = nextFilm(),
        signed = moves.splice(0)
      if (!was.sentences.length) return
      set({ words: '', signing: false })
      const words = Promise.allSettled(was.sentences.map((one) => one.live?.words)).then(() =>
        was.sentences.some((one) => one.words === undefined)
          ? undefined
          : together(was.sentences.map((one) => one.words)),
      )
      const from = was.sentences[0]!.from,
        to = was.sentences.at(-1)!.to ?? performance.now()
      releaseAfter(words)
      each?.(
        { from, to, words, film: () => was.film.clip(from, to), rest: () => restOf(was), moves: signed },
        cancelled,
      )
    }
    /** When they last did something. A talk can be quiet for a while, and the live place is for somebody else then. */
    let busyAt = performance.now()

    const startedAt = performance.now()
    let look: ReturnType<typeof watchSigning> | undefined,
      werentUp = false
    const raises = watchForRaised()
    /** They were last seen holding a hand up then, and it's no sign until it has come down. */
    let raisedAt: number | undefined
    const isRaising = (seen: Look) => {
      const means = raised?.()
      if (raisedAt !== undefined && (!areUp(seen.hands) || !you)) {
        raisedAt = look = undefined
        return false
      }
      if (!you || (!means && raisedAt === undefined)) return false
      const { width, height } = picture.camera,
        its = raises(
          seen.hands.map((points) => points.map(({ x, y }) => ({ x: (x * frame.width) / frame.height, y }))),
          {
            x: (you.x * width - frame.x) / frame.height,
            y: (you.y * height - frame.y) / frame.height,
            width: (you.width * width) / frame.height,
          },
          seen.at,
        )
      if (raisedAt !== undefined) {
        if (its.isHigh) raisedAt = seen.at
        if (seen.at - raisedAt < RAISED.leavesMs) return true
        // It isn't up there any more, and it isn't down either. So they're signing, since it left.
        raisedAt = undefined
        look = undefined
        upSince ??= seen.at - RAISED.leavesMs
        return false
      }
      if (
        !means ||
        its.since === undefined ||
        (last() && last()!.to === undefined && its.since - last()!.from > RAISED.comesUpMs)
      )
        return false
      raisedAt = seen.at
      drop()
      moves.length = 0
      set({ signing: false, words: '' })
      means()
      return true
    }
    /** Two people are there and it isn't clear yet who signs: since when, and since when hands have been up. */
    const thinkingMs = atDesk ? DESK_IDLE.thinkingMs : NOBODY_THERE_MS
    let twoSince: number | undefined,
      upSince: number | undefined,
      watchedAt = startedAt
    let waitForRest = false
    if (desk)
      cancelSentence = () => {
        if (!last()) return
        shut(performance.now())
        waitForRest = true
        look = undefined
        handOver(true)
      }
    // A camera producing no frames, or a detector still loading, cannot
    // keep the light on forever. This timer does not depend on callbacks.
    let idle: ReturnType<typeof setTimeout> | undefined
    const checkIdle = () => {
      if (over) return
      const nowAt = performance.now()
      if (!firstVisit && isWatching()) watchedAt = nowAt
      const remaining = thinkingMs - (nowAt - watchedAt)
      if (remaining <= 0) void done()
      else idle = setTimeout(checkIdle, remaining)
    }
    if (handsOnly) idle = setTimeout(checkIdle, thinkingMs)
    let visible = false,
      lit = false,
      framedFrom = startedAt
    const framing = () => {
      if (!firstVisit || over) return
      const framed = visible && lit && now.help !== 'two'
      if (framed !== now.framed) {
        if (!last()) {
          if (framed) {
            framedFrom = performance.now()
            nextFilm()
          }
          sent.from(framed ? framedFrom : Infinity)
        }
        set({ framed })
      }
    }
    const hands = (seen: Look) => {
      if (firstVisit) {
        lit = !seen.dark
        framing()
        if (!last() && (!now.framed || seen.at < framedFrom)) {
          look = undefined
          upSince = undefined
          if (now.help !== 'two' && now.help !== (lit ? undefined : 'dark')) set({ help: lit ? undefined : 'dark' })
          return
        }
        if (last() && areUp(seen.hands)) watchedAt = seen.at
      }
      if (waitForRest && areUp(seen.hands)) {
        if (seen.at - watchedAt >= thinkingMs) void done()
        return
      }
      waitForRest = false
      if ((each && !desk) || isWatching() || (desk && areUp(seen.hands))) watchedAt = seen.at
      if (each && !last() && !areUp(seen.hands)) {
        // Nobody needs a film of nothing.
        if (seen.at - filmedFrom > IN_A_TALK.filmsNothingMs) nextFilm()
        if (isWatching()) busyAt = seen.at
        if (!desk && line && seen.at - busyAt > IN_A_TALK.lineRestsMs) {
          line.close(staysFor())
          line = undefined
          isCalled = false
          calls = 0
          sent.again()
        }
      } else busyAt = seen.at
      if (twoSince !== undefined) {
        // Nobody is read before it's clear whose hands these are.
        upSince = areUp(seen.hands) ? (upSince ?? seen.at) : undefined
        if (now.help === 'two' && seen.at - Math.max(twoSince, watchedAt) > NOBODY_THERE_MS) void done()
        return
      }
      if (isRaising(seen)) return
      look ??= watchSigning(seen.at)
      const { happens, since = seen.at, help, moved, up } = look(seen)
      which.look(seen)
      if (up) moves.push(moved)
      else if (!werentUp) {
        werentUp = true
        sent.watched()
      }
      if (happens === 'starts' || happens === 'goes on') {
        // Hands that were up at the very first look came up before it.
        if (last()?.to !== undefined || !last()) {
          const from = werentUp ? (upSince ?? since) : startedAt
          open(firstVisit ? Math.max(framedFrom, from) : from)
        }
        upSince = undefined
        // You were the only one there when it began. Whoever comes now isn't you.
        if (you) sure = true
        // From here on it sees for itself when they've finished.
        if (now.blind) set({ blind: false })
      }
      if (happens === 'pauses' || happens === 'ends') shut(since)
      if (happens === 'nothing') drop()
      if (now.help !== 'two' && now.help !== help) set({ help })
      const signing = up && last()?.to === undefined && Boolean(last())
      if (signing !== now.signing) set({ signing })
      // While it's blind these looks are from a while ago, and there are newer ones to come.
      if (happens === 'ends' && each) handOver()
      else if (happens === 'ends' || (happens === 'nobody' && !now.blind && seen.at - watchedAt >= thinkingMs))
        void done()
    }
    /** It has now looked at everything since the camera came on, and there were no hands. */
    const caughtUp = () => {
      if (now.blind) {
        drop()
        set({ blind: false })
      }
    }

    /** `sure` once you were there alone, or said which one is you. `them` is everybody else, painted over until they've really left. */
    let you: Face | undefined,
      youSeenAt = 0,
      aloneSince = 0,
      sure = false,
      them: { face: Face; at: number }[] = [],
      twoSeenAt = -Infinity
    let frame = frameFor(picture.camera, picture.size)
    const isYou = (face: Face) => {
      you = face
      youSeenAt = performance.now()
    }
    const show = () => {
      // The frame never moves while they sign: that would change how the signs look. Painting somebody over can't wait.
      if (!isBusy()) frame = frameFor(picture.camera, picture.size, you)
      picture.cut({
        ...frame,
        hide: you
          ? hideFor(
              picture.camera,
              frame,
              you,
              them.map(({ face }) => face),
            )
          : [],
      })
    }
    /** It's clear again who signs. */
    const decided = () => {
      twoSince = pick = undefined
      show()
      if (now.help === 'two') set({ help: undefined, picture: picture.canvas })
    }
    const askWhich = (people: Face[]) => {
      // Until they say, nobody is sent or filmed. They see the camera's own picture instead.
      picture.cut({ ...frame, hide: [{ x: 0, width: frame.width }] })
      if (now.help !== 'two') set({ help: 'two', picture: picture.all })
      pick = (side) => {
        // Shown as a mirror: your left is the camera's right.
        const chosen = side === 'left' ? people.at(-1)! : people[0]!,
          at = performance.now()
        isYou(chosen)
        sure = true
        them = people.filter((one) => one !== chosen).map((face) => ({ face, at }))
        // Hands that were up before could have been anybody's.
        upSince = undefined
        decided()
      }
    }
    const faces = (seen: Face[]) => {
      const at = performance.now(),
        people = couldBeYou(seen)
      if (firstVisit) {
        visible = people.length === 1 || (sure && !!you && !!sameAs(you, people))
        framing()
      }
      // Missing face detection at startup is not evidence that someone left.
      // Never cut off a sign in progress or a conversation.
      if (
        atDesk &&
        !isBusy() &&
        !isWatching() &&
        !people.length &&
        youSeenAt &&
        at - Math.max(youSeenAt, watchedAt) >= DESK_IDLE.awayMs
      ) {
        void done()
        return
      }
      if (people.length > 1) twoSeenAt = at
      if (!sure && at - twoSeenAt < (now.help === 'two' ? LEFT_MS : TWO_PEOPLE_FOR_MS)) {
        if (people.length < 2 || isBusy()) return
        twoSince ??= at
        if (at - twoSince >= TWO_PEOPLE_FOR_MS) askWhich(people)
        return
      }
      if (you) {
        const me = sameAs(you, seen)
        // While your own face is missed, a new one could be you. Only the ones that were there already are somebody else.
        const others = people.filter((one) => (me ? one !== me : them.some(({ face }) => sameAs(face, [one]))))
        if (me) isYou(me)
        else if (at - youSeenAt > LEFT_MS && !isBusy()) {
          you = undefined
          sure = false
          them = []
        }
        if (you)
          them = [
            ...others.map((face) => ({ face, at })),
            ...them.filter((one) => at - one.at < LEFT_MS && !sameAs(one.face, others)),
          ]
        if (at - aloneSince > TWO_PEOPLE_FOR_MS) sure = Boolean(you)
      } else if (people[0]) {
        isYou(people[0])
        aloneSince = at
      }
      if (twoSince === undefined) show()
      else decided()
    }
    // Nothing they sign while nobody's looking may be missed, so all of it counts.
    // While somebody signs to them they most likely only watch, and then there's nothing to read.
    const blind = () => {
      clearTimeout(late)
      if (last() || isWatching()) return
      set({ blind: true })
      open(startedAt)
    }
    // A slow or unavailable detector is never consent to stream an idle desk.
    const late = handsOnly ? undefined : setTimeout(blind, FINDER_LATE_MS)
    const stopLooking = lookAt(picture, {
      hands,
      faces,
      looking: () => clearTimeout(late),
      blind: handsOnly ? () => void done(new Fault('cant-film')) : blind,
      ...(!firstVisit && { caughtUp }),
    })

    const stopWaiting = camera.gone(unplugged)
    document.addEventListener('visibilitychange', hidden)
    const cancel = () => {
      sent.close()
      line?.close(0)
    }
    closeAll = (discard = false) => {
      over = true
      cancelSentence = undefined
      closeAll = undefined
      clearTimeout(again)
      clearTimeout(late)
      clearTimeout(idle)
      shut(performance.now())
      stopLooking()
      mine.film.stop()
      stopWaiting()
      document.removeEventListener('visibilitychange', hidden)
      picture.close()
      camera.close()
      pick = undefined
      if (discard) return cancel()
      // The last sentence is still on its way. Then the place goes to somebody else.
      finishing.add(cancel)
      void Promise.allSettled([pending, ...mine.sentences.map((one) => one.live?.words)]).then(() => {
        if (!finishing.delete(cancel)) return
        line?.close(staysFor())
        sent.close()
      })
    }
    set({ phase: 'watching', picture: picture.canvas, track: picture.track, instead: camera.instead ?? false })
  }

  /** The hands came down, or somebody said so. */
  async function done(fault?: Fault) {
    if (now.phase !== 'watching') return
    const mine = ++round
    closeAll?.()
    await readAll(() => mine !== round, fault)
  }

  /** The camera is off. The words of the last sentences are still on their way. */
  async function readAll(isOver: () => boolean, fault?: Fault) {
    const all = parts.flatMap((one) => one.sentences)
    if (!all.length)
      return set(
        fault ? { phase: 'failed', fault, picture: undefined } : { phase: 'nothing', ...USUAL, picture: undefined },
      )
    set({ phase: 'reading', signing: false, help: undefined, fault })
    await Promise.allSettled(all.map((one) => one.live?.words))
    if (isOver()) return
    if (all.some((one) => one.words === undefined)) set({ phase: 'film' })
    else set({ phase: wordsNow() ? 'read' : 'nothing', words: wordsNow() })
  }

  /** All of it in the order it was signed: words where there are some, and films of the rest. */
  async function restOf(part: Part) {
    const all: (string | Clip)[] = [],
      films = new Map(stretchesOf(part).map(({ some, clip }) => [some[0], clip]))
    for (const one of part.sentences) {
      if (one.words) all.push(one.words)
      const clip = films.get(one)
      if (clip) all.push(await clip)
    }
    return all
  }
  /** Whatever the line didn't bring: each stretch of it as one film, cut once. */
  function stretchesOf({ film, sentences }: Part) {
    const all: Sentence[][] = []
    sentences.forEach((one, i) => {
      if (one.words !== undefined) return
      const last = all.at(-1)
      if (last && sentences[i - 1] === last.at(-1) && !one.clip && one.to! - last[0]!.from < LONGEST_FILM_S * 1_000)
        last.push(one)
      else all.push([one])
    })
    return all.map((some) => ({ some, clip: (some[0]!.clip ??= film.clip(some[0]!.from, some.at(-1)!.to!)) }))
  }

  return {
    get now() {
      return now
    },
    get moves(): readonly number[] {
      return moves
    },
    /** The hand they signed with, when that was clear. */
    get leads() {
      return which.leads()
    },
    listen(heard: () => void) {
      listeners.add(heard)
      return () => {
        listeners.delete(heard)
      }
    },
    /** For anybody who'd rather press than put their hands down. */
    done: () => void done(),
    cancelSentence: () => cancelSentence?.(),
    /** Escape outside a continuing session. The camera goes off at once. */
    stop() {
      if (now.phase !== 'watching' && now.phase !== 'opening' && now.phase !== 'reading') return
      round++
      closeAll?.()
      set({ phase: 'stopped', signing: false, picture: undefined })
    },
    /** The first time, and for "I wasn't done": what was signed before stays in front. */
    begin: () => void begin(),
    /** Which of two people is you. */
    pick: (side: Side) => pick?.(side),
    /** Whether there's anything to lose. */
    get signed() {
      return parts.some((one) => one.sentences.length > 0)
    },
    /** For keeping it until it can be read. */
    rest: async () => (await Promise.all(parts.map(restOf))).flat(),
    /** Films of everything that was signed, to be read once more by the careful one. */
    films: () =>
      Promise.all(
        parts
          .filter((one) => one.sentences.length)
          .map(({ film, sentences }) => film.clip(sentences[0]!.from, sentences.at(-1)!.to ?? performance.now())),
      ),
    /** Somebody left. Nothing stays on. */
    discard() {
      round++
      closeAll?.(true)
      for (const cancel of finishing) cancel()
      finishing.clear()
      parts.length = moves.length = 0
      listeners.clear()
    },
    close() {
      round++
      closeAll?.()
      listeners.clear()
    },
  }
}
