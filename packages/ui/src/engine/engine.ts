// One Kakite. Whatever goes on when a screen closes lives in here: who you are, your things, the camera, the talk, the signer.
// The notch, the window and a web page only show it. It's made inside a page and never at the top of a file, because our server draws pages for many people at once.
import { newStore, type Store } from '@kakite/core/store'
import type { QueryClient } from '@tanstack/react-query'
import { keepsCopy, newAsks } from './copy.ts'
import { newMe } from './me.ts'
import { newLinkTalk } from './link.ts'
import { newLive } from './live.ts'
import { newRoom } from './room.ts'
import { newInApp } from './in-app.ts'
import { newMayISign } from './may-i-sign.ts'
import { newAsleep } from './asleep.ts'
import { newHandsHere } from './hands.ts'
import { newInWindow } from './in-window.ts'
import { newTalks } from './kept/talks.ts'
import { newTable } from './table.ts'
import { newTalking } from './talking.ts'
import { newStage } from './stage.ts'
import { newWhoGets } from './who-gets.ts'
import { newFirst } from './first.ts'
import { newDays } from './days.ts'
import { newInbox } from './inbox.ts'
import { newPapers } from './papers.ts'
import { newMayI } from './may-i.ts'
import { newLesson } from './lesson.ts'
import { newTheSigner } from './signer.ts'
import { newTurns } from './turns.ts'
import { newPhoneCamera } from './phone-camera.ts'
import { newOwnFilms } from './own-films.ts'
import { newWishes } from './kept/wishes.ts'
import { newFilms } from './kept/films.ts'
import { newBox } from './box.ts'
import { newThings } from './kept/things.ts'
import { newPractice } from './practice.ts'
import { newDeeds } from './deeds.ts'
import { newDue } from './due.ts'
import { newSay } from './say.ts'
import { newReviews } from './kept/reviews.ts'
import { newSigns } from './signs.ts'
import { newSigning } from './signing.ts'
import { newCamera } from './camera.ts'
import { newOffers } from './offers.ts'
import { newPresses } from './presses.ts'
import { newForm } from './form.ts'
import { newFound } from './found.ts'
import { newQuestions } from './questions.ts'

export type Engine = {
  /** Everything our server was asked, and what it said. */
  asks: QueryClient
  /** What this device had kept is there again. Before that nothing is asked, or an empty answer would stand over it. */
  isReady: Store<boolean>
  /** Who's here. */ me: ReturnType<typeof newMe>
  /** For its parts: this runs as long as Kakite is on, and what comes back stops it. */
  whileOn: (runs: () => () => void) => void
  /** What goes on, and who goes first. */ first: ReturnType<typeof newFirst>
  camera: ReturnType<typeof newCamera>
  mayI: ReturnType<typeof newMayI>
  turns: ReturnType<typeof newTurns>
  /** Who takes what's signed while Kakite's own window is in front. */ inWindow: ReturnType<typeof newInWindow>
  signing: ReturnType<typeof newSigning>
  signs: ReturnType<typeof newSigns>
  signer: ReturnType<typeof newTheSigner>
  reviews: ReturnType<typeof newReviews>
  things: ReturnType<typeof newThings>
  /** What people wrote to them. */ inbox: ReturnType<typeof newInbox>
  /** What they attached. */ papers: ReturnType<typeof newPapers>
  /** What's in their calendar. */ days: ReturnType<typeof newDays>
  practice: ReturnType<typeof newPractice>
  /** What's done on this very device. */ deeds: ReturnType<typeof newDeeds>
  /** What rang and still lies there. */ due: ReturnType<typeof newDue>
  /** Every sentence to Kakite comes in here first. */ say: ReturnType<typeof newSay>
  /** "Send", with the words in a box of another app. */ box: ReturnType<typeof newBox>
  films: ReturnType<typeof newFilms>
  wishes: ReturnType<typeof newWishes>
  ownFilms: ReturnType<typeof newOwnFilms>
  phone: ReturnType<typeof newPhoneCamera>
  table: ReturnType<typeof newTable>
  talks: ReturnType<typeof newTalks>
  hands: ReturnType<typeof newHandsHere>
  /** Who gets what you sign in a talk. */ whoGets: ReturnType<typeof newWhoGets>
  /** What stands where the talk is drawn. */ stage: ReturnType<typeof newStage>
  /** The computer was locked, or it slept. */ asleep: ReturnType<typeof newAsleep>
  talking: ReturnType<typeof newTalking>
  room: ReturnType<typeof newRoom>
  /** A meeting or a phone call in another app. */ inApp: ReturnType<typeof newInApp>
  /** What was said to “Shall I sign it?”. */ mayISign: ReturnType<typeof newMayISign>
  link: ReturnType<typeof newLinkTalk>
  offers: ReturnType<typeof newOffers>
  live: ReturnType<typeof newLive>
  presses: ReturnType<typeof newPresses>
  /** The form in front of them that's being filled in. */ form: ReturnType<typeof newForm>
  /** Files by their name. */ found: ReturnType<typeof newFound>
  questions: ReturnType<typeof newQuestions>
  lesson: ReturnType<typeof newLesson>
  /** From here on it's alive. What comes back ends it. */
  begin: () => () => void
}

export function newEngine(): Engine {
  const engine = {} as Engine
  engine.asks = newAsks()
  engine.isReady = newStore(false)
  const running: (() => () => void)[] = [() => keepsCopy(engine.asks, () => engine.isReady.set(true))]
  engine.whileOn = (runs) => void running.push(runs)
  // Each part holds on to the engine and asks it for the others, so none of them has to come first.
  engine.me = newMe(engine)
  engine.first = newFirst(engine)
  engine.camera = newCamera(engine)
  engine.mayI = newMayI()
  engine.turns = newTurns(engine)
  engine.inWindow = newInWindow()
  engine.signing = newSigning(engine)
  engine.signs = newSigns(engine)
  engine.signer = newTheSigner(engine)
  engine.reviews = newReviews(engine)
  engine.things = newThings(engine)
  engine.inbox = newInbox(engine)
  engine.papers = newPapers(engine)
  engine.days = newDays(engine)
  engine.practice = newPractice(engine)
  engine.deeds = newDeeds()
  engine.due = newDue(engine)
  engine.say = newSay(engine)
  engine.box = newBox(engine)
  engine.films = newFilms(engine)
  engine.wishes = newWishes(engine)
  engine.ownFilms = newOwnFilms()
  engine.phone = newPhoneCamera(engine)
  engine.table = newTable(engine)
  engine.talks = newTalks(engine)
  engine.hands = newHandsHere(engine)
  engine.whoGets = newWhoGets(engine)
  engine.stage = newStage(engine)
  engine.asleep = newAsleep(engine)
  engine.talking = newTalking(engine)
  engine.room = newRoom(engine)
  engine.inApp = newInApp(engine)
  engine.mayISign = newMayISign(engine)
  engine.link = newLinkTalk(engine)
  engine.offers = newOffers(engine)
  engine.live = newLive(engine)
  engine.presses = newPresses(engine)
  engine.form = newForm(engine)
  engine.found = newFound(engine)
  engine.questions = newQuestions(engine)
  engine.lesson = newLesson()
  engine.begin = () => {
    const ends = running.map((runs) => runs())
    return () => {
      for (const end of ends) end()
    }
  }
  return engine
}
