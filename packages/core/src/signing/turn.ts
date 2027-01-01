// One turn of signing, from the camera going on to the words. It has no screen: whoever shows it listens to `now`.
//
// Two things happen at once. Each sentence is read live, over the line. And everything is filmed here, on the device.
// Whatever the line didn't bring is cut out of the film, and `rest` hands it over to be kept and read from there.
import { asFault, Fault } from '../faults.ts'
import { newState } from '../store.ts'
import { couldBeYou, type Face } from './cut.ts'
import { startFilm } from './film.ts'
import { lookAt } from './hands.ts'
import { DESK_IDLE, FINDER_LATE_MS, IN_A_TALK, NOBODY_THERE_MS, RAISED } from './numbers.ts'
import { raisedInTurn } from './raised.ts'
import { openSent } from './sent.ts'
import { allWordsOf, filmsOf, restOf, wordsIn, type Part, type Sentence } from './signed-parts.ts'
import { isSlow } from './speed.ts'
import { USUAL, type TurnNow, type TurnOptions } from './turn-now.ts'
import { areUp, watchSigning, type Look, type Side } from './watching.ts'
import { newTurnLine } from './turn-line.ts'
import { watchWhich } from './which-hand.ts'
import { whoSigns } from './who-signs.ts'
import { openYourself, type Yourself } from './yourself.ts'

export type Turn = ReturnType<typeof newTurn>

export function newTurn({
  server,
  signer,
  camera: wanted,
  hand = 'right',
  page = document,
  uses,
  waits = false,
  firstVisit = false,
  atDesk = false,
  staysFor = () => 0,
  isWatching = () => false,
  starting,
  each,
  raised,
}: TurnOptions) {
  const parts: Part[] = []
  const state = newState<TurnNow>({ phase: 'opening', words: '', ...USUAL }),
    set = state.change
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
  const isBusy = () => state.now().signing || state.now().blind
  const wordsNow = () => wordsIn(parts)

  /** The camera was unplugged, or another app took it. What was signed until now is read. */
  const unplugged = () => void done(new Fault('camera-lost'))
  const hidden = () => {
    if (page.hidden) void done()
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
    let yourself: Yourself | undefined
    try {
      yourself = await openYourself({
        camera: wanted,
        turned: hand === 'left',
        uses,
        isWanted: () => !isOver() && !(atDesk && each && page.hidden),
      })
      if (yourself) watch(yourself)
      else if (!isOver()) set({ phase: 'nothing' })
    } catch (error) {
      yourself?.close()
      if (!isOver()) {
        round++
        set(parts.length ? { phase: 'stopped', fault: asFault(error) } : { phase: 'failed', fault: asFault(error) })
      }
    }
  }

  function watch({ camera, picture, close }: Yourself) {
    const desk = Boolean(each && atDesk)
    // Practice never needs idle video. Both framing and the pre-roll stay local.
    const handsOnly = desk || firstVisit
    const sent = openSent(picture, handsOnly)
    if (firstVisit) sent.from(Infinity)
    let mine: Part = { film: startFilm(picture.track), sentences: [] },
      filmedFrom = performance.now()
    parts.push(mine)
    let over = false
    const last = () => mine.sentences.at(-1)
    const line = newTurnLine({
      server,
      signer,
      sent,
      staysFor,
      isAt: desk ? 'desk' : each ? 'talk' : 'once',
      isOver: () => over,
      busy: (busy) => set({ busy }),
      lastMinute: (lastMinute) => set({ lastMinute }),
      slow: (weak) => set({ weak }),
      ends: (why) => void done(why),
    })
    if (!waits && !firstVisit) line.call()

    // A desk camera can stay open while the line belongs to someone else.
    // Wait for the final transcript, unless another sentence already needs it.
    let pending: Promise<unknown> | undefined
    const releaseAfter = (read: Promise<unknown>) => {
      if (!desk) return
      pending = read
      const release = () => {
        if (over || pending !== read || last()) return
        pending = undefined
        line.rests()
      }
      void read.then(release, release)
    }
    const connect = (sentence: Sentence) => {
      line.call()
      const { from } = sentence
      sent.signing(from)
      // No line at all: it's in the film.
      if (!line.now) return
      sentence.live = line.now.sentence(from)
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
        set({ signing: false, begun: false, words: '' })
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
      set({ words: '', signing: false, begun: false })
      const words = allWordsOf(was)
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
    const raising = raisedInTurn({
      means: () => raised?.(),
      you: () => who.inFrame(picture.camera),
      /** They held it up while they were signing, and that's a sign. */
      isSigning: (since) => Boolean(last() && last()!.to === undefined && since - last()!.from > RAISED.comesUpMs),
      // Whatever comes next is looked at from the beginning.
      down: (since) => {
        look = undefined
        if (since !== undefined) upSince ??= since
      },
      up: () => {
        drop()
        moves.length = 0
        set({ signing: false, begun: false, words: '' })
      },
    })
    const thinkingMs = atDesk ? DESK_IDLE.thinkingMs : NOBODY_THERE_MS
    /** Since when hands have been up. */
    let upSince: number | undefined,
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
    // No picture may ever come, or nobody to look at it. The light goes out then too, so this counts by itself.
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
      const framed = visible && lit && state.now().help !== 'two'
      if (framed !== state.now().framed) {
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
        if (!last() && (!state.now().framed || seen.at < framedFrom)) {
          look = undefined
          upSince = undefined
          if (state.now().help !== 'two') set({ help: lit ? undefined : 'dark' })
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
        if (!desk && line.now && seen.at - busyAt > IN_A_TALK.lineRestsMs) line.rests()
      } else busyAt = seen.at
      if (who.unclearSince !== undefined) {
        // Nobody is read before it's clear whose hands these are.
        upSince = areUp(seen.hands) ? (upSince ?? seen.at) : undefined
        if (state.now().help === 'two' && seen.at - Math.max(who.unclearSince, watchedAt) > NOBODY_THERE_MS) void done()
        return
      }
      if (raising(seen)) return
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
        who.began()
        // From here on it sees for itself when they've finished.
        set({ blind: false })
      }
      if (happens === 'pauses' || happens === 'ends') shut(since)
      if (happens === 'nothing') drop()
      const isTooClose = !last() && who.isClose && (!help || help === 'no-hands')
      if (state.now().help !== 'two') set({ help: isTooClose ? 'close' : help })
      const signing = up && last()?.to === undefined && Boolean(last())
      set({ signing, begun: mine.sentences.length > 0 })
      // While it's blind these looks are from a while ago, and there are newer ones to come.
      if (happens === 'ends' && each) handOver()
      else if (happens === 'ends' || (happens === 'nobody' && !state.now().blind && seen.at - watchedAt >= thinkingMs))
        void done()
    }
    /** It has now looked at everything since the camera came on, and there were no hands. */
    const caughtUp = () => {
      if (state.now().blind) {
        drop()
        set({ blind: false })
      }
    }

    const who = whoSigns({
      picture,
      isBusy,
      isAsked: () => state.now().help === 'two',
      asks: (picks) => {
        pick = picks
        // They see the camera's own picture instead.
        set({ help: 'two', picture: picture.everybody })
      },
      decided: (picked) => {
        pick = undefined
        // Hands that were up before could have been anybody's.
        if (picked) upSince = undefined
        if (state.now().help === 'two') set({ help: undefined, picture: picture.you })
      },
    })
    const faces = (seen: Face[]) => {
      const at = performance.now(),
        people = couldBeYou(seen)
      if (firstVisit) {
        visible = who.isThere(people)
        framing()
      }
      // Missing face detection at startup is not evidence that someone left.
      // Never cut off a sign in progress or a conversation.
      if (
        atDesk &&
        !isBusy() &&
        !isWatching() &&
        !people.length &&
        who.seenAt &&
        at - Math.max(who.seenAt, watchedAt) >= DESK_IDLE.awayMs
      ) {
        void done()
        return
      }
      who.look(seen, people, at)
      if (who.withOthers !== state.now().withOthers) set({ withOthers: who.withOthers })
    }
    // Nothing they sign while nobody's looking may be missed, so all of it counts.
    // While somebody signs to them they most likely only watch, and then there's nothing to read.
    const blind = () => {
      clearTimeout(late)
      if (last() || isWatching()) return
      set({ blind: true })
      open(startedAt)
    }
    // A slow or unavailable detector is never consent to stream an idle desk, or somebody who only sits in a talk.
    const needsHands = handsOnly || Boolean(each),
      late = needsHands ? undefined : setTimeout(blind, FINDER_LATE_MS)
    const stopLooking = lookAt(picture, {
      hands,
      faces,
      looking: () => clearTimeout(late),
      blind: needsHands ? () => void done(new Fault('cant-film')) : blind,
      ...(!firstVisit && { caughtUp }),
    })

    const stopWaiting = camera.gone(unplugged)
    page.addEventListener('visibilitychange', hidden)
    const cancel = () => {
      sent.close()
      line.close(0)
    }
    closeAll = (discard = false) => {
      over = true
      cancelSentence = undefined
      closeAll = undefined
      line.stopsTrying()
      clearTimeout(late)
      clearTimeout(idle)
      shut(performance.now())
      stopLooking()
      mine.film.stop()
      stopWaiting()
      page.removeEventListener('visibilitychange', hidden)
      close()
      pick = undefined
      if (discard) return cancel()
      // The last sentence is still on its way. Then the place goes to somebody else.
      finishing.add(cancel)
      void Promise.allSettled([pending, ...mine.sentences.map((one) => one.live?.words)]).then(() => {
        if (!finishing.delete(cancel)) return
        line.close()
        sent.close()
      })
    }
    set({ phase: 'watching', picture: picture.you, track: picture.track, instead: camera.instead ?? false })
  }

  /** The hands came down, or somebody said so. */
  async function done(fault?: Fault) {
    if (state.now().phase !== 'watching') return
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
    set({ phase: 'reading', signing: false, begun: false, help: undefined, fault })
    await Promise.allSettled(all.map((one) => one.live?.words))
    if (isOver()) return
    if (all.some((one) => one.words === undefined)) set({ phase: 'film' })
    else set({ phase: wordsNow() ? 'read' : 'nothing', words: wordsNow() })
  }

  return {
    get now() {
      return state.now()
    },
    get moves(): readonly number[] {
      return moves
    },
    /** The hand they signed with, when that was clear. */
    get leads() {
      return which.leads()
    },
    listen: state.hear,
    /** For anybody who'd rather press than put their hands down. */
    done: () => void done(),
    cancelSentence: () => cancelSentence?.(),
    /** Escape outside a continuing session. The camera goes off at once. */
    stop() {
      if (state.now().phase !== 'watching' && state.now().phase !== 'opening' && state.now().phase !== 'reading') return
      round++
      closeAll?.()
      set({ phase: 'stopped', signing: false, begun: false, picture: undefined })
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
    films: () => filmsOf(parts),
    /** Somebody left. Nothing stays on. */
    discard() {
      round++
      closeAll?.(true)
      for (const cancel of finishing) cancel()
      finishing.clear()
      parts.length = moves.length = 0
      state.end()
    },
    close() {
      round++
      closeAll?.()
      state.end()
    },
  }
}
