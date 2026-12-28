// One turn of signing, from the camera going on to the words. It has no screen: whoever shows it listens to `now`.
//
// Two things happen at once. Each sentence is read live, over the line. And everything is filmed here, on the device.
// Whatever the line didn't bring is cut out of the film, and `rest` hands it over to be kept and read from there.
import { asFault, Fault, type FaultCode } from '../faults.ts'
import { openCamera, type Camera } from './camera.ts'
import { couldBeYou, cutFor, nearestTo, type Face } from './cut.ts'
import { startFilm, type Clip, type Film } from './film.ts'
import { lookAt } from './hands.ts'
import { openLine, type Line, type LineServer } from './line.ts'
import { FINDER_LATE_MS, LONGEST_FILM_S, SECONDS_AHEAD, TWO_PEOPLE_FOR_MS } from './numbers.ts'
import { openPicture, type Picture } from './picture.ts'
import { openSent } from './sent.ts'
import { watchSigning, type Help, type Look } from './watching.ts'

export type Side = 'left' | 'right'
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
  help?: Help | 'two'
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
  fault?: Fault
}
export type Turn = ReturnType<typeof newTurn>

type Sentence = { from: number; to?: number; words?: string; /** The film of this one, and of those after it that belong to it. */ clip?: Promise<Clip>; live?: { end: (to: number) => void; words: Promise<string> } }
/** From one time the camera went on until it went off. "I wasn't done" starts another. */
type Part = { film: Film; sentences: Sentence[] }

const OUT_OF_HOURS: FaultCode[] = ['your-day-used', 'hours-used', 'stopped']
const TRY_LINE_AGAIN_MS = 4_000, MOST_LINE_TRIES = 4
const USUAL = { signing: false, blind: false, busy: false, weak: false, lastMinute: false }
const together = (words: (string | undefined)[]) => words.filter(Boolean).join(' ')

/** Nothing happens until `begin`. */
export function newTurn({ server, camera: wanted }: { server: LineServer; camera?: string | undefined }) {
  const parts: Part[] = []
  let now: TurnNow = { phase: 'opening', words: '', ...USUAL }
  const listeners = new Set<() => void>()
  const set = (change: Partial<TurnNow>) => { now = { ...now, ...change }; for (const heard of listeners) heard() }
  /** How much the hands moved, look by look: the shape of what was signed. */
  const moves: number[] = []
  let closeAll: (() => void) | undefined, round = 0, pick: ((side: Side) => void) | undefined
  const wordsNow = () => together(parts.flatMap((one) => one.sentences.map(({ words }) => words)))

  /** The camera was unplugged, or another app took it. What was signed until now is read. */
  const unplugged = () => void done(new Fault('camera-lost'))
  const hidden = () => { if (document.hidden) void done() }

  async function begin() {
    const mine = ++round, isOver = () => mine !== round
    set({ phase: 'opening', help: undefined, fault: undefined, picture: undefined, ...USUAL })
    let camera: Camera | undefined, picture: Picture | undefined
    try {
      camera = await openCamera(wanted)
      if (isOver()) return camera.close()
      picture = await openPicture(camera.track)
      if (isOver()) { picture.close(); return camera.close() }
      watch(camera, picture)
    } catch (error) {
      camera?.close()
      if (!isOver()) { round++; set(parts.length ? { phase: 'stopped', fault: asFault(error) } : { phase: 'failed', fault: asFault(error) }) }
    }
  }

  function watch(camera: Camera, picture: Picture) {
    const film = startFilm(picture.track), sent = openSent(picture), mine: Part = { film, sentences: [] }
    parts.push(mine)
    let line: Line | undefined, tries = 0, again: ReturnType<typeof setTimeout> | undefined, over = false
    const last = () => mine.sentences.at(-1)

    const callLine = () => {
      tries++
      line = openLine({
        server, sent,
        ready: () => { tries = 0 },
        left: (seconds) => {
          set({ lastMinute: seconds < SECONDS_AHEAD })
          if (seconds < 1) void done()
        },
        slow: (weak) => { if (weak !== now.weak) set({ weak }) },
        lost: ({ code }) => {
          line = undefined
          if (over) return
          // For the film too. Going on would only waste what they sign.
          if (OUT_OF_HOURS.includes(code)) return void done(new Fault(code))
          if (code === 'places-taken') set({ busy: true })
          if (tries >= MOST_LINE_TRIES) return
          again = setTimeout(callLine, TRY_LINE_AGAIN_MS)
        },
      })
    }
    callLine()

    const open = (from: number) => {
      const sentence: Sentence = { from }
      mine.sentences.push(sentence)
      sent.signing(from)
      // No line at all: it's in the film.
      if (!line) return
      sentence.live = line.sentence(from)
      sentence.live.words.then((words) => { sentence.words = words; set({ words: wordsNow() }) }, () => {})
    }
    const shut = (to: number) => { const sentence = last(); if (sentence && sentence.to === undefined) { sentence.to = to; sent.still(to); sentence.live?.end(to) } }

    const startedAt = performance.now()
    let look: ReturnType<typeof watchSigning> | undefined, werentUp = false
    const hands = (seen: Look) => {
      look ??= watchSigning(seen.at)
      const { happens, since = seen.at, help, moved, up } = look(seen)
      if (up) moves.push(moved)
      else if (!werentUp) { werentUp = true; sent.watched() }
      if (happens === 'starts' || happens === 'goes on') {
        // Hands that were up at the very first look came up before it.
        if (last()?.to !== undefined || !last()) open(werentUp ? since : startedAt)
        // From here on it sees for itself when they've finished.
        if (now.blind) set({ blind: false })
      }
      if (happens === 'pauses' || happens === 'ends') shut(since)
      if (now.help !== 'two' && now.help !== help) set({ help })
      const signing = up && last()?.to === undefined && Boolean(last())
      if (signing !== now.signing) set({ signing })
      if (happens === 'ends' || happens === 'nobody') void done()
    }

    let you: Face | undefined, twoSince: number | undefined, asked = false
    const cut = (other?: Face) => picture.cut(cutFor(picture.camera, picture.size, you, other))
    const faces = (seen: Face[]) => {
      const people = couldBeYou(seen)
      if (you) {
        const [me, ...others] = [nearestTo(you, seen), ...people.filter((one) => one !== nearestTo(you!, seen))]
        if (me) you = me
        // Never while they sign: a picture that moves would change how the signs look.
        if (!now.signing && !now.blind) cut(others[0])
        if (asked || !others.length) return
      } else if (people.length === 1) { [you] = people; twoSince = undefined; if (!now.signing && !now.blind) cut(); return }
      if (people.length < 2) { twoSince = undefined; return }
      twoSince ??= performance.now()
      if (now.signing || now.blind || performance.now() - twoSince < TWO_PEOPLE_FOR_MS) return
      asked = true
      set({ help: 'two', picture: picture.all })
      pick = (side) => {
        // Shown as a mirror: your left is the camera's right.
        const chosen = side === 'left' ? people.at(-1)! : people[0]!
        you = chosen
        cut(people.find((one) => one !== chosen))
        pick = undefined
        set({ help: undefined, picture: picture.canvas })
      }
    }
    // Nothing they sign while nobody's looking may be missed, so all of it counts.
    const blind = () => { clearTimeout(late); if (last()) return; set({ blind: true }); open(startedAt) }
    const late = setTimeout(blind, FINDER_LATE_MS)
    const stopLooking = lookAt(picture, { hands, faces, looking: () => clearTimeout(late), blind })

    camera.track.addEventListener('ended', unplugged)
    document.addEventListener('visibilitychange', hidden)
    closeAll = () => {
      over = true
      closeAll = undefined
      clearTimeout(again)
      clearTimeout(late)
      shut(performance.now())
      stopLooking()
      film.stop()
      camera.track.removeEventListener('ended', unplugged)
      document.removeEventListener('visibilitychange', hidden)
      picture.close()
      camera.close()
      pick = undefined
      // The last sentence is still on its way. Then the place goes to somebody else.
      void Promise.allSettled(mine.sentences.map((one) => one.live?.words)).then(() => { line?.close(); sent.close() })
    }
    set({ phase: 'watching', picture: picture.canvas })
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
    if (!all.length) return set(fault ? { phase: 'failed', fault, picture: undefined } : { phase: 'nothing', ...USUAL, picture: undefined })
    set({ phase: 'reading', signing: false, help: undefined, fault })
    await Promise.allSettled(all.map((one) => one.live?.words))
    if (isOver()) return
    if (all.some((one) => one.words === undefined)) set({ phase: 'film' })
    else set({ phase: wordsNow() ? 'read' : 'nothing', words: wordsNow() })
  }

  /** Whatever the line didn't bring: each stretch of it as one film, cut once. */
  function stretchesOf({ film, sentences }: Part) {
    const all: Sentence[][] = []
    sentences.forEach((one, i) => {
      if (one.words !== undefined) return
      const last = all.at(-1)
      if (last && sentences[i - 1] === last.at(-1) && !one.clip && one.to! - last[0]!.from < LONGEST_FILM_S * 1_000) last.push(one)
      else all.push([one])
    })
    return all.map((some) => ({ some, clip: (some[0]!.clip ??= film.clip(some[0]!.from, some.at(-1)!.to!)) }))
  }

  return {
    get now() { return now },
    get moves(): readonly number[] { return moves },
    listen(heard: () => void) { listeners.add(heard); return () => { listeners.delete(heard) } },
    /** For anybody who'd rather press than put their hands down. */
    done: () => void done(),
    /** Escape. The camera goes off at once. */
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
    get signed() { return parts.some((one) => one.sentences.length > 0) },
    /** All of it in the order it was signed: words where there are some, and films of the rest. For keeping it until it can be read. */
    async rest() {
      const all: (string | Clip)[] = []
      for (const part of parts) {
        const films = new Map(stretchesOf(part).map(({ some, clip }) => [some[0], clip]))
        for (const one of part.sentences) { if (one.words) all.push(one.words); const clip = films.get(one); if (clip) all.push(await clip) }
      }
      return all
    },
    /** Films of everything that was signed, to be read once more by the careful one. */
    films: () => Promise.all(parts.filter((one) => one.sentences.length).map(({ film, sentences }) => film.clip(sentences[0]!.from, sentences.at(-1)!.to ?? performance.now()))),
    /** Somebody left. Nothing stays on. */
    close() { round++; closeAll?.(); listeners.clear() },
  }
}
