// A talk with somebody who's there. They talk, and it's written down and signed. You sign or type, and a voice says it.
// It has no screen: whoever shows it listens to `now`. The camera isn't here either. Whoever has it hands over what was signed.
// Each part of it is a file of its own. Here they're put together, and here stands everything that can be done with a talk.
import { browserEar } from '../hearing/browser.ts'
import { withSecond } from '../hearing/second.ts'
import { askWhich, type Unsure } from '../hearing/sure.ts'
import { UNKNOWN } from '../languages.ts'
import { looksEnglish } from '../signing/shorter.ts'
import type { Line, Theirs, Yours } from './kinds.ts'
import { newLesson } from './lesson.ts'
import { newListening } from './listening.ts'
import { newMissed } from './missed.ts'
import { TALK } from './numbers.ts'
import { newPeople } from './people.ts'
import { newRoom } from './room.ts'
import { newSaying } from './saying.ts'
import { newShorter } from './shorter.ts'
import { newSigning } from './signing.ts'
import { newState, type Opens } from './state.ts'
import { isMissed, isMyTurn, SAY } from './steer.ts'
import { newTheirWords } from './their-words.ts'
import { newToSigner } from './to-signer.ts'
import { newVoice } from './voice.ts'
import { newYourWords } from './your-words.ts'

export type { Line, Lost, Missed, TalkNow, Theirs, Turned, Yours } from './kinds.ts'
export type Talk = ReturnType<typeof newTalk>

export function newTalk({ isHere = false, numbered = 0, ear = browserEar, again, ...opens }: Opens) {
  const talk = newState(opens),
    { ways, call, link, tell, change, isOver, isEnglish, staysHere, lively } = talk,
    voice = call?.voice ?? newVoice({ sound: opens.sound }),
    people = (link?.people ?? newPeople)({
      now: () => talk.now,
      tell,
      late: () => talk.ear?.lateMs ?? 0,
      isHere,
      mayCut: ({ language }) => isEnglish(language),
      before: numbered,
      says: () => ways().says ?? { how: true, angry: false },
    })
  const room = newRoom(talk),
    signing = newSigning(talk),
    toSigner = newToSigner(talk, signing),
    // Through a link each of them is heard where they are, and there it has been heard again already.
    opensEar =
      again && !link
        ? withSecond(ear, {
            again,
            // What Kakite says itself isn't somebody who talks.
            talked: (since) => (talk.saying ? undefined : people.talked?.(since)),
            isOther: () => !isEnglish(talk.now.language),
          })
        : ear,
    theirWords = newTheirWords(talk, { opensEar, room, people, signing, toSigner }),
    listening = newListening(talk, { room, people, theirWords })
  const saying = newSaying(talk, { voice, people, room }),
    yourWords = newYourWords(talk, saying, theirWords),
    lesson = newLesson(talk, signing),
    missed = newMissed(talk, signing),
    shorter = newShorter(talk, signing)
  const { say } = saying,
    { myTurn } = yourWords,
    { openEar, endDraft, sentence } = theirWords

  /** What was really said or heard, and nobody asked to forget. */
  const stays = (one: Line) =>
    one.by === 'them' ? !staysHere(one) : !one.isUnkept && (one.is === 'said' || one.is === 'read')
  function end() {
    if (isOver()) return
    missed.drops()
    yourWords.close()
    people.close()
    listening.close()
    voice.close()
    saying.close()
    talk.hands = 'down'
    const { signer, isForgetting, lines } = talk.now
    // Whatever was never said is gone, and it says so by not being there. So is what somebody asked not to be kept.
    tell({
      phase: 'over',
      isQuiet: false,
      behind: 0,
      shortens: undefined,
      deaf: undefined,
      hard: undefined,
      sound: undefined,
      wants: undefined,
      missed: undefined,
      taken: undefined,
      moment: undefined,
      ...(isForgetting && { people: [] }),
      lines: lines
        .map((one): Line => (one.by === 'them' ? { ...one, isDraft: false } : saying.atTheEnd(one)))
        .filter(stays),
      instead: undefined,
    })
    signing.close(signer)
    talk.mic?.close()
  }

  function signAgain(id: string) {
    const line = talk.now.lines.find((one) => one.id === id)
    if (line?.by !== 'them') return
    change<Theirs>(id, { isLooked: true, isSure: true })
    signing.sign(id, line.english ?? line.words)
  }
  function fine() {
    if (talk.now.hard === 'together') people.fine()
    tell({ hard: undefined })
    room.isUnderstood()
  }

  return {
    get now() {
      return talk.now
    },
    listen: talk.listen,
    open: listening.open,
    end,
    /** 0 to 1. Nothing, as long as nobody can know. */
    level: () => talk.mic?.level(),
    /** They said themselves that it should stop listening, or the computer was locked. */
    rest: listening.rest,
    /** One press, and it listens again. */
    goOn() {
      lively()
      if (talk.now.phase === 'rests') listening.open()
    },
    /** The last time anything was heard or said, by the clock of this page. */
    heardAt: () => talk.livelyAt,
    /** "I'm still listening" was read. */
    stays: lively,

    /* ---------- the voice ---------- */

    wake: saying.wake,
    /** The call can't hear it any more, in the middle of a word. It waits, and is said from its beginning. */
    cut: () => voice.stop(),
    hush: saying.hush,
    /** Stop, pressed: what isn't said yet isn't, and the voice stops in the middle. */
    takeBack: () => saying.takeBack('press'),
    /** What waits to be said isn't said, and it comes back: nobody knows yet who it's for. */
    unsaid: saying.unsaid,
    late: saying.late,
    sayAnyway: saying.sayAnyway,
    /** Your hands have really begun, and whoever is somewhere else can't see it. */
    oneMoment: saying.oneMoment,
    /** Never said, and it won't be. */
    leaves: saying.leaves,

    /* ---------- what you sign, type or press ---------- */

    /** Your hands. While they're up you don't look at anybody who signs to you, so they wait. */
    hands(are: 'down' | 'up' | 'read') {
      if (are === talk.hands || isOver()) return
      talk.hands = are
      if (are === 'up') saying.takeBack('hands')
      if (are !== 'down') lively()
      if (are !== 'up') saying.noMoment()
      if (are === 'up') talk.now.signer?.wait()
      else if (talk.now.signer?.now.phase === 'waiting') talk.now.signer.goOn()
      tell({})
    },
    /** What the camera read, and when it was signed. What was somebody's try isn't said. */
    signed(words: string, from = performance.now(), to = from) {
      if (!lesson.takes(words, from, to)) yourWords.tellThem(words, TALK.holdsMs.signed)
    },
    /** What you typed. They hear it. */
    tell: (words: string) => yourWords.tellThem(words),
    phrase: yourWords.phrase,
    /** Exactly this, for a button that says so. */
    say: (words: string) => say(words),
    sayAgain(id: string) {
      const line = talk.now.lines.find((one) => one.id === id)
      if (line?.by === 'you') {
        change<Yours>(id, { isUnheard: false })
        say(line.words)
      }
    },
    meantThat: yourWords.meantThat,
    meantBoth: () => tell({ instead: undefined }),
    myTurn,
    /** Signed or typed to Kakite, and not to them. `true`: it was about this talk. */
    asked(words: string) {
      if (isMyTurn(words)) {
        myTurn()
        return true
      }
      if (isMissed(words)) {
        void missed.missed()
        return true
      }
      return false
    },

    /* ---------- what they said ---------- */

    /** They typed it here themselves. It's theirs, and it's signed like anything they say. */
    typed(words: string, id: string = crypto.randomUUID()) {
      const its = words.trim()
      if (!its || isOver()) return
      lively()
      sentence({ id, words: its, unsure: [], ...(!looksEnglish(its) && { language: UNKNOWN }) })
    },
    /** They've read what may be wrong in it, and that's enough. */
    looked: (id: string) => change<Line>(id, { isLooked: true }),
    /** "Sorry, could you say that in another way?" */
    otherwise(id: string) {
      change<Theirs>(id, { isLooked: true })
      say(SAY.otherwise)
    },
    /** "Sorry, was that 15 or 50?" */
    ask(id: string, which: Unsure) {
      change<Theirs>(id, { unsure: [] })
      say(askWhich(which))
    },
    /** They know it's that one. */
    sure(id: string) {
      change<Theirs>(id, { unsure: [] })
    },
    closer() {
      tell({ hard: undefined })
      room.isUnderstood()
      say(SAY.closer)
    },
    /** It isn't as hard as it looked. */
    fine,
    oneAtATime() {
      people.fine()
      tell({ hard: undefined })
      say(SAY.oneAtATime, { loud: 1 })
    },
    /** They went to another place in it. What was said after that place comes once more, and nobody wants to see the rest of what's being signed. */
    rewinds(ids: readonly string[]) {
      if (isOver()) return
      const gone = new Set(ids)
      endDraft()
      talk.now.signer?.stop()
      tell({ behind: 0, missed: undefined, lines: talk.now.lines.filter((one) => !gone.has(one.id)) })
      // Half a sentence from before mustn't go on in the middle of another one.
      if (talk.mic) openEar()
    },

    /* ---------- who's there ---------- */

    name: people.name,
    same: people.same,
    was: people.was,
    canFix: people.canFix,
    /** There's only one other person, and this is who. */
    isWith(who: string | undefined) {
      tell({ who })
    },

    /* ---------- the signer ---------- */

    /** One of theirs, signed once more. */
    signAgain,
    /** All they said, from the beginning. */
    allAgain: () => signing.onceMore(talk.now.lines.filter((one) => one.by === 'them').filter((one) => !one.isDraft)),
    /** After the signer couldn't come. */
    tryAgain() {
      signing.mayTryAgain()
      talk.now.signer?.tryAgain()
    },
    skip() {
      const { signer } = talk.now
      tell({ shortens: undefined })
      if (signer) signer.skipTo(signer.parts.length - 1)
    },
    shorter: () => void shorter(),
    reads: signing.reads,
    tells: signing.tells,

    /* ---------- somebody learns a sign ---------- */

    teaches: lesson.teaches,
    shows: lesson.shows,
    showsAgain: lesson.showsAgain,
    showsNothing: lesson.showsNothing,
    tries: lesson.tries,
    get isTrying() {
      return lesson.isTrying()
    },

    /* ---------- what you missed, and what isn't written down ---------- */

    missed: () => void missed.missed(),
    lastWords: missed.lastWords,
    knowsIt: missed.knowsIt,
    /** They asked for it: nothing of this talk is left, and nothing more is kept. Switched off again, only what's said from then on is. */
    forget(is: boolean) {
      if (is) missed.drops()
      tell({
        isForgetting: is,
        ...(is && { lines: talk.now.lines.slice(-1).map((one) => ({ ...one, isUnkept: true })), missed: undefined }),
      })
    },
    /** Whoever said this asked for it not to be kept. */
    isUnkept: (one: Line) => (one.by === 'them' ? staysHere(one) : Boolean(one.isUnkept)),
  }
}
