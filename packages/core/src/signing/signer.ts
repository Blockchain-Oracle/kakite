// Somebody signs to you, one sentence at a time. Live first, over the place you just signed on. When there's none, films are made instead.
// Either way it lands on strips, and there's one hand that plays them: it waits, goes back, and is slower, wherever they came from.
import { asFault, Fault, type FaultCode } from '../faults.ts'
import type { Signer } from '../ways.ts'
import type { Said } from './call.ts'
import { TALK } from '../talk/numbers.ts'
import { isInSight, whenSightChanges } from './in-sight.ts'
import { keepSign, signedHere, type Signed } from './kept-signs.ts'
import { SIGNER } from './numbers.ts'
import { takePlace, type LineServer } from './place.ts'
import { newPainter } from './see-through.ts'
import { openReel, openTape, stripOf, type Reel, type Strip, type Tape } from './tape.ts'
import { secondsFor, type Part } from './to-sign.ts'

/** `film`: the sentence with this number. Without a line, films are all there is: that's how somebody else sees it, who opened a link. */
type Opens = {
  line?: LineServer
  film: (part: number, gone: AbortSignal) => Promise<Blob>
  /** A film of this sentence that came with the app. */ own?: (part: number) => (() => Promise<Blob>) | undefined
  signer: Signer
  parts: Part[]
  slower?: boolean
  /** A talk: more comes, and the place stays this long after the last sentence. */ staysMs?: number
  /** What somebody else said is only kept as long as the talk itself. */ kept?: Signed
}
export type SignerNow = {
  /** `coming`: the words are there, and the signer isn't yet. `words`: the signer can't come, and `fault` says why. */
  phase: 'coming' | 'signing' | 'waiting' | 'done' | 'words'
  /** The sentence it's at. */
  at: number
  slower: boolean
  /** There's something to look at. */
  isThere: boolean
  /** How many there are by now. */
  of: number
  /** Nobody had a live place for us, so it comes as films, a while later. */
  isLate: boolean
  fault?: Fault | undefined
}
type Source = {
  /** How much signing comes in a second. */ pace?: number
  sign: (part: number) => void
  /** What isn't finished is dropped, and nothing more comes. */ close: (forMs?: number) => void
  ahead: number
}
/** Nobody has a place for us, or it broke. A film needs none. */
const FILMS_HELP: FaultCode[] = ['places-taken', 'sign-speak-down']
/** A page that was asleep doesn't jump ahead. */
const LONGEST_STEP_MS = 100
/** As far as a sentence can be that nobody knows the end of yet. */
const ALMOST = 0.94

export type OpenSigner = ReturnType<typeof newSigner>
export function newSigner({
  line,
  film,
  own,
  signer,
  parts: atFirst,
  slower = false,
  staysMs = SIGNER.afterMs,
  kept = signedHere,
}: Opens) {
  const parts = [...atFirst]
  let now: SignerNow = { phase: 'coming', at: 0, slower, isThere: false, of: parts.length, isLate: false },
    isOver = false
  const hearing = new Set<() => void>(),
    painter = newPainter()
  const tell = (change: Partial<SignerNow>) => {
    if (isOver || Object.entries(change).every(([name, value]) => now[name as keyof SignerNow] === value)) return
    now = { ...now, ...change }
    for (const hear of hearing) hear()
  }

  /* ---------- where the strips come from ---------- */

  const nameOf = (part: number) => `${signer} ${parts[part]!.signs}`
  const strips: (Strip | undefined)[] = parts.map((_, part) => kept.get(nameOf(part))),
    asked = new Set<number>(),
    /** Our own film of it didn't open. */ lost = new Set<number>()
  let source: Source | undefined,
    onlyFilms = !line,
    filmsSince = 0,
    /** What came before this one was let go. */ oldest = 0
  const isWhole = (part: number) => Boolean(strips[part]?.isWhole)
  const wholeNow = (part: number, strip: Strip) => {
    strip.isWhole = true
    strips[part] = strip
    keepSign(kept, nameOf(part), strip)
    more()
  }
  const cannot = (fault: Fault) => {
    leave()
    reel?.close()
    reel = undefined
    runs = false
    tell({ phase: 'words', fault })
  }
  /** What was begun and never finished is signed again. */
  const dropHalf = () => {
    for (const part of asked)
      if (!isWhole(part)) {
        asked.delete(part)
        strips[part] = undefined
        if (part === now.at) {
          reel?.close()
          reel = undefined
          begun = false
          moment = 0
        }
      }
  }
  function leave(forMs = 0) {
    source?.close(forMs)
    source = undefined
    dropHalf()
  }
  const broke = (from: Source) => (error: unknown) => {
    if (source !== from || isOver) return
    const fault = asFault(error)
    leave()
    if (onlyFilms || !FILMS_HELP.includes(fault.code)) return cannot(fault)
    onlyFilms = true
    filmsSince = performance.now()
    tell({ isLate: true })
    more()
  }
  /** Asks for the next ones, no further ahead than needed: what's begun is paid for. */
  function more() {
    if (isOver || !runs) return
    for (
      let part = now.at;
      part < Math.min(parts.length, now.at + 1 + Math.max(source?.ahead ?? 0, own ? 1 : 0));
      part += 1
    ) {
      if (asked.has(part) || isWhole(part)) continue
      const ours = lost.has(part) ? undefined : own?.(part)
      if (ours) {
        asked.add(part)
        ours()
          .then(stripOf)
          .then(
            (strip) => {
              if (!isOver) wholeNow(part, strip)
            },
            () => {
              lost.add(part)
              asked.delete(part)
              more()
            },
          )
        continue
      }
      if (part > now.at + (source?.ahead ?? 0)) break
      if (!source) {
        source = line && !onlyFilms ? live(line) : fromFilms()
        return more()
      }
      asked.add(part)
      source.sign(part)
    }
    if (parts.every((_, part) => part < oldest || isWhole(part))) leave(staysMs)
  }

  function live(server: LineServer): Source {
    let tape: Tape | undefined,
      writes: number | undefined,
      settles: ReturnType<typeof setTimeout> | undefined,
      isClosed = false
    const waiting: number[] = [],
      later = new Set<ReturnType<typeof setTimeout>>(),
      place = takePlace(server, signer)
    /** Its picture is a moment behind what it says. */
    const soon = (what: () => void) => {
      const it = setTimeout(() => {
        later.delete(it)
        if (!isClosed) what()
      }, SIGNER.pictureLateMs)
      later.add(it)
    }
    const finish = () => {
      if (writes === undefined) return
      const part = writes,
        strip = strips[part]
      writes = undefined
      tape?.rest()
      if (strip?.config) wholeNow(part, strip)
    }
    const starts = (part: number) => {
      clearTimeout(settles)
      const strip = strips[part]
      if (writes === part) {
        if (strip && tape) strip.startsAt ??= tape.at
        return
      }
      finish()
      if (!tape || !asked.has(part)) return
      writes = part
      strips[part] = Object.assign(tape.begin(), { startsAt: 0 })
    }
    const said = (one: Said) => {
      if (one.type === 'slg.render.started' && one.client_event_id) {
        const part = Number(one.client_event_id.split(' ')[1])
        if (Number.isInteger(part)) soon(() => starts(part))
      }
      if (one.type === 'slg.render.done')
        soon(() => {
          clearTimeout(settles)
          settles = setTimeout(() => {
            if (!isClosed) finish()
          }, SIGNER.settlesMs)
        })
      if (one.type === 'error' && !one.fatal) failed(new Fault('sign-speak-down'))
    }
    const done = place.use({ signs: true, said, lost: (why) => failed(why) })
    let call: Awaited<typeof place.admitted> | undefined
    /** There's a picture. What's signed before that, nobody sees. */
    let isReady = false
    const tooLate = setTimeout(() => failed(new Fault('places-taken')), SIGNER.startsWithinMs)
    const render = (part: number) => place.sign(`part ${part} ${crypto.randomUUID()}`, parts[part]!.signs)
    const mine: Source = {
      ahead: SIGNER.aheadLive,
      get pace() {
        return tape?.pace ?? 1
      },
      sign(part) {
        if (isReady) render(part)
        else waiting.push(part)
      },
      close(forMs) {
        if (isClosed) return
        isClosed = true
        clearTimeout(tooLate)
        clearTimeout(settles)
        for (const it of later) clearTimeout(it)
        tape?.close()
        if (call && [...asked].some((part) => !isWhole(part))) call.hush()
        done(forMs)
      },
    }
    const failed = broke(mine)
    void (async () => {
      call = await place.admitted
      if (isClosed) return
      tape = await openTape(await place.picture, () => failed(new Fault('sign-speak-down')))
      if (isClosed) return tape.close()
      clearTimeout(tooLate)
      isReady = true
      for (const part of waiting.splice(0)) render(part)
      // They already stand there, a moment before the first sign.
      const first = [...asked].find((part) => !strips[part])
      if (writes === undefined && first !== undefined) {
        writes = first
        strips[first] = tape.begin()
      }
    })().catch(failed)
    return mine
  }

  function fromFilms(): Source {
    const gone = new AbortController()
    const mine: Source = {
      ahead: SIGNER.aheadFilms,
      sign(part) {
        film(part, gone.signal)
          .then(stripOf)
          .then((strip) => {
            if (!gone.signal.aborted) wholeNow(part, strip)
          })
          .catch(failed)
      },
      close() {
        gone.abort()
      },
    }
    const failed = broke(mine)
    return mine
  }

  /* ---------- playing them ---------- */

  /** `begun`: enough of this sentence was here, and it's being signed. */
  let runs = true,
    begun = false,
    moment = 0,
    reel: Reel | undefined,
    before = performance.now(),
    stalledAt = before,
    frame = 0,
    rests: ReturnType<typeof setTimeout> | undefined
  /** Played for the first time, they come into it. Again, it begins with the first sign. */
  function go(part: number, isAgain = false) {
    reel?.close()
    reel = undefined
    begun = false
    moment = isAgain ? Math.max(0, (strips[part]?.startsAt ?? 0) - SIGNER.pictureLateMs) : 0
    stalledAt = performance.now()
    tell({ at: part, phase: strips[part] ? 'signing' : 'coming' })
    more()
  }
  /** How much of a sentence has to be here, so that it can be signed to its end without waiting for more. */
  const inHandFor = (part: number, speed: number) => {
    const all = secondsFor([parts[part]!]) * 1_000,
      pace = source?.pace || 1
    return Math.min(all, Math.max(SIGNER.cushionMs, all * (1 - pace / speed)))
  }
  function step(at: number) {
    frame = requestAnimationFrame(step)
    const passed = Math.min(at - before, LONGEST_STEP_MS),
      strip = strips[now.at],
      last = strip?.pictures.at(-1),
      speed = now.slower ? SIGNER.slower : 1
    before = at
    if (!runs || now.phase === 'done') return
    if (!strip?.config || !last || (!reel && !strip.isWhole && last.at < SIGNER.cushionMs)) {
      if (at - stalledAt > SIGNER.stallsMs) tell({ phase: 'coming' })
      return
    }
    reel ??= openReel(strip, moment, () => {
      reel = undefined
      const from = source
      if (from) broke(from)(new Fault('sign-speak-down'))
      else cannot(new Fault('cant-show-signer'))
    })
    if (strip.isWhole) moment = Math.min(moment + passed * speed, last.at)
    else {
      // Until there's enough to sign it through, they only stand there.
      begun ||= strip.startsAt !== undefined && last.at - strip.startsAt >= inHandFor(now.at, speed)
      const asFar = begun
          ? last.at
          : strip.startsAt === undefined
            ? last.at - SIGNER.cushionMs
            : strip.startsAt - SIGNER.pictureLateMs,
        thin = Math.min(1, Math.max(SIGNER.slowest, (last.at - moment) / SIGNER.thinMs))
      moment = Math.max(moment, Math.min(moment + passed * speed * thin, asFar))
    }
    const picture = reel.at(moment)
    if (picture) {
      painter.draw(picture)
      picture.close()
      stalledAt = at
      tell({ isThere: true, phase: 'signing' })
    }
    if (!strip.isWhole || moment < last.at) return
    if (now.at + 1 < parts.length) go(now.at + 1)
    else tell({ phase: 'done' })
  }
  frame = requestAnimationFrame((at) => {
    before = stalledAt = at
    step(at)
  })

  const wait = () => {
    if (!runs || now.phase === 'done' || now.phase === 'words') return
    runs = false
    tell({ phase: 'waiting' })
    // Somebody else could use the place.
    rests = setTimeout(leave, SIGNER.restsMs)
  }
  const goOn = () => {
    clearTimeout(rests)
    if (isOver || runs) return
    runs = true
    stalledAt = performance.now()
    tell({ phase: strips[now.at] ? 'signing' : 'coming', fault: undefined })
    more()
  }
  const tryAgain = () => {
    onlyFilms = !line
    tell({ isLate: false })
    goOn()
  }
  /** A page nobody can see gets no pictures. What was coming would be lost. */
  let wentAway = false
  const seen = () => {
    if (!isInSight()) {
      if (wentAway) return
      wentAway = runs && now.phase !== 'done'
      if (wentAway) {
        wait()
        leave(SIGNER.afterMs)
      }
    } else if (wentAway) {
      wentAway = false
      goOn()
    }
  }
  const stopsLooking = whenSightChanges(seen)

  more()
  return {
    parts,
    canvas: painter.canvas,
    get now() {
      return now
    },
    /** How far into its sentence it is, from 0 to 1. One that isn't all here yet is measured against how long it should take, and never says it's finished. */
    get through() {
      if (now.phase === 'done') return 1
      const strip = strips[now.at]
      if (strip?.startsAt === undefined) return 0
      const lasts = strip.isWhole
          ? (strip.pictures.at(-1)?.at ?? 0) - strip.startsAt
          : secondsFor([parts[now.at]!]) * 1_000,
        is = lasts > 0 ? (moment - strip.startsAt) / lasts : 0
      return Math.max(0, Math.min(strip.isWhole ? 1 : ALMOST, is))
    },
    listen(hear: () => void) {
      hearing.add(hear)
      return () => {
        hearing.delete(hear)
      }
    },
    wait,
    goOn,
    /** The sentence it's at, from its first sign. When it's over, all of it. */
    again() {
      const from = now.phase === 'done' ? 0 : now.at
      go(from, true)
      goOn()
    },
    back() {
      go(Math.max(0, now.phase === 'done' ? parts.length - 1 : now.at - 1), true)
      goOn()
    },
    /** One sentence they pressed. */
    from(part: number) {
      go(part, true)
      goOn()
    },
    slower(is: boolean) {
      tell({ slower: is })
    },
    /** Something else was said meanwhile. It's signed after what's there. */
    add(some: Part[]) {
      if (isOver || !some.length) return
      const next = parts.length
      parts.push(...some)
      // Signed before in this talk, it's still here.
      some.forEach((_, i) => {
        strips[next + i] = kept.get(nameOf(next + i))
      })
      while (now.at - oldest > TALK.keepsSigned) {
        strips[oldest] = undefined
        asked.delete(oldest)
        oldest += 1
      }
      if (onlyFilms && line && performance.now() - filmsSince > TALK.liveAgainMs) {
        leave()
        onlyFilms = false
        tell({ isLate: false })
      }
      tell({ of: parts.length })
      if (now.phase === 'done') go(next)
      else more()
    },
    /** What nobody has seen yet is left out, up to this one. The place stays. */
    skipTo(part: number) {
      if (part <= now.at || part >= parts.length) return
      if (now.phase === 'words') onlyFilms = !line
      while (oldest < part) {
        strips[oldest] = undefined
        asked.delete(oldest)
        oldest += 1
      }
      leave(SIGNER.restsMs)
      go(part)
      goOn()
    },
    /** Nobody wants to see the rest of it. What comes next begins at once. */
    stop() {
      if (isOver || now.phase === 'done' || now.phase === 'words') return
      clearTimeout(rests)
      while (oldest < parts.length) {
        strips[oldest] = undefined
        asked.delete(oldest)
        oldest += 1
      }
      leave(SIGNER.restsMs)
      reel?.close()
      reel = undefined
      begun = false
      runs = true
      tell({ phase: 'done', at: parts.length - 1 })
    },
    /** After it couldn't come. */
    tryAgain,
    /** With `forMs` the place stays ready, for what they sign next. */
    close(forMs: number = SIGNER.afterMs) {
      if (isOver) return
      cancelAnimationFrame(frame)
      clearTimeout(rests)
      stopsLooking()
      leave(forMs)
      reel?.close()
      isOver = true
      hearing.clear()
    },
  }
}
