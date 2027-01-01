// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import {
  asksForAnswers,
  WHAT_TO_SAY,
  whichOffered,
  type Answers,
  type Offered,
  type ToAnswer,
} from '@kakite/core/asking/answers'
import { saidToCard } from '@kakite/core/cards/card'
import { inDanger } from '@kakite/core/help/danger'
import { asFault, Fault, FAULTS } from '@kakite/core/faults'
import { newJob } from '@kakite/core/kept/job'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { refusesMemory } from '@kakite/core/memory/told'
import { NO_SECRETS } from '@kakite/core/memory/never'
import { leavePlace } from '@kakite/core/signing/place'
import { asksToSign } from '@kakite/core/signing/to-sign'
import { asksToShow } from '@kakite/core/kept/phrase'
import { newNote, type Change } from '@kakite/core/kept/thing'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { answersTo, asLetter, lookUp, othersOf } from '../data/answering.ts'
import { letterGoes } from '../data/letter-goes.ts'
import { asDeleted, make, theDraft, type Made } from '../data/making.ts'
import { begin } from '../engine/jobs.ts'
import { ownerOf } from '../engine/kept/things.ts'
import type { Signed } from '../engine/signed.ts'
import { type Signs } from '../engine/signer.ts'
import { SentLate, UntilSent } from '../moments/kept.tsx'
import { Letter } from '../moments/letter.tsx'
import { Result } from '../moments/result.tsx'
import { Own } from '../moments/sign-it.tsx'
import { YourWords } from '../moments/words.tsx'
import { Reply } from '../parts/reply.tsx'
import { useNote } from '../use/note.ts'
import { usePaperRef } from '../use/paper-ref.ts'
import { useEngine } from '../use/provider.tsx'
import { type Meant } from '../use/signer.ts'
import { useSave } from '../use/things.ts'
import type { Selecting } from './about.tsx'
import { Names, namesOf, ToPick } from './answers.tsx'
import { InDanger, openPhone } from './danger.tsx'
import { useEnter } from './enter.tsx'
import { useFront } from './front.tsx'
import { showsInWindow } from './says-done.tsx'
import { Give, inShort, isAboutPicture, Seen } from './seen.tsx'
import type { InFront, Keep } from './shape-context.ts'
import type { Showing } from './showing.tsx'
import { useSignsTo } from './signs-to.tsx'

/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600
/** "Send the message" once came back as nine words about something else. */
const A_FEW_WORDS = 12

export function useKeep(
  say: (answer: ReactNode) => void,
  path: string,
  showing: Showing,
  about: Selecting,
  front: RefObject<InFront | undefined>,
  signs: Signs & { /** What "sign this to me" is about, when nothing is selected. */ meant: () => Meant | undefined },
) {
  const engine = useEngine()
  const save = useSave()
  const enter = useEnter()
  const tell = useNote()
  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0),
    here = useRef(path)
  /** Up to this one, they pressed Escape. Then what they told Kakite to do doesn't happen, and nothing is said about it. */
  const stopped = useRef(0),
    stop = () => {
      stopped.current = turn.current
      offers.current = undefined
      toFront.notYet()
    }
  const [isWriting, setIsWriting] = useState(false)
  const [lookup, looking] = useState<number>()
  /** The last question about what they selected, so they can go on: "Easier, please." */
  const answered = useRef<{ at: string; of: string; asked: string; said: string }>(undefined)
  /** A few answers they're picking from. They stay while they sign "the second one". */
  const offers = usePaperRef<{
    got: Answers
    at: string
    asked: ToAnswer | undefined
    /** The letter that has one of them now. */ was?: Change
  }>(path)
  useLayoutEffect(() => {
    here.current = path
  }, [path])
  // No work that settles after sign-out may speak to the next person.
  const active = useRef(true)
  useLayoutEffect(() => {
    active.current = true
    return () => {
      active.current = false
      stopped.current = ++turn.current
    }
  }, [])
  const toFront = useFront({ front, at: path, say, keep: (...with_) => keep(...with_), seen: signs.seen })
  /** This one speaks now. What it wants to say is only said while they still want it, here. */
  const speaks = () => {
    toFront.notYet()
    const mine = (turn.current += 1),
      isWanted = () => stopped.current < mine
    return {
      mine,
      isWanted,
      show: (answer: ReactNode) => {
        if (turn.current === mine && isWanted() && here.current === path) say(answer)
      },
    }
  }

  /* ---------- a letter of theirs, in front of them ---------- */

  /** There's a name on it now. What they signed for it goes along, so the card can have it read once more. */
  const goesWith = (signed: Signed | undefined) => async (letter: Change, to: string) => {
    const mine = turn.current,
      id = await letterGoes({ engine, save }, letter, to, toFront.forJob(signed, undefined, true).begin)
    if (!active.current || turn.current !== mine || here.current !== path) return
    toFront.putJob(id)
    toFront.showJob(id)
  }
  const letterOf = (made: Made) => {
    const { note } = made,
      others = othersOf(note)
    return (
      <Letter
        key={`${note.id} ${turn.current}`}
        made={made}
        first={note.words}
        goes={goesWith(undefined)}
        done={() => say(null)}
        {...(others && {
          more: [{ says: 'The other answers', does: () => showOffers(others, undefined, say, note) }],
        })}
      />
    )
  }
  const putAway = (note: Change) =>
    void save(note).catch((error) => {
      const { code, says } = asFault(error)
      if (code === 'sign-in-first') enter()
      else tell({ words: says })
    })
  /** "Send it", and the last letter isn't open any more. Then it lies here again, and says what's still missing. */
  const toLastLetter = async (words: string, show: (answer: ReactNode) => void) => {
    if (front.current || !saidToCard(words)) return false
    const note = theDraft(await engine.things.now().catch(() => []))
    if (note) show(letterOf({ note }))
    return Boolean(note)
  }

  /* ---------- a few answers to a message, to pick from ---------- */

  const pick = (one: Offered) => {
    const from = offers.current
    if (!from) return
    speaks()
    const made = asLetter(one, from.got, from.was),
      { note } = made
    offers.current = undefined
    // From here on, "shorter" is about the letter.
    about.drop()
    putAway(note)
    say(letterOf(made))
  }
  const showOffers = (got: Answers, asked: ToAnswer | undefined, show: (answer: ReactNode) => void, was?: Change) => {
    offers.current = got.is === 'nothing' ? undefined : { got, asked, at: path, ...(was && { was }) }
    show(
      <ToPick
        key={turn.current}
        got={got}
        pick={pick}
        to={(to) => void offer({ ...asked, to })}
        isAgain={Boolean(was)}
        done={() => {
          stop()
          say(null)
        }}
        {...(asked && !asked.found && { lookUp: () => void look(asked) })}
      />,
    )
  }
  /** What's open in them may stand in their apps. Then they're thought of once more. */
  const look = async (asked: ToAnswer) => {
    const { mine, isWanted } = speaks()
    offers.current = undefined
    try {
      const { id, found: comes } = await lookUp(engine, asked)
      toFront.putJob(id)
      if (turn.current !== mine || !isWanted()) return
      toFront.showJob(id)
      const found = await comes
      if (found && turn.current === mine && isWanted() && here.current === path) {
        toFront.putJob()
        void offer({ ...asked, found })
      }
    } catch (error) {
      const { code, says } = asFault(error)
      if (code === 'sign-in-first') enter()
      else tell({ words: says })
    }
  }
  /** It reads the message in front of them, and thinks of what they could answer. */
  const offer = async (again?: ToAnswer, words = WHAT_TO_SAY) => {
    const { mine, isWanted, show } = speaks(),
      there = again ? undefined : showing.forQuestion(),
      selected = there ? undefined : about.now,
      asked = again ?? (there ? { sees: there.sees } : selected && { selected: selected.words })
    offers.current = undefined
    showing.stopWaiting()
    if (!asked) {
      show(
        <Reply
          small={words}
          done={() => {
            showing.stopWaiting()
            say(null)
          }}
          more={
            <div className="gap">
              <Give />
            </div>
          }
        >
          <Own>Show me the message, and I’ll think of a few.</Own>
        </Reply>,
      )
      showing.waitFor(() => void offer())
      return
    }
    setIsWriting(true)
    showing.setIsLooking(Boolean(asked.sees))
    show(
      <Reply
        small={words}
        done={() => {
          stop()
          say(null)
        }}
      >
        Reading it
      </Reply>,
    )
    const got = await answersTo(engine, asked).catch(asFault)
    if (turn.current !== mine) return
    setIsWriting(false)
    showing.setIsLooking(false)
    if (!isWanted()) return
    if (!(got instanceof Fault)) return showOffers(got, asked, show)
    const { code } = got
    show(
      <Reply
        small={words}
        done={() => say(null)}
        more={
          (FAULTS[code].again || code === 'not-written') && (
            <div className="gap">
              <button type="button" className="dark white" onClick={() => void offer(asked)}>
                Try again
              </button>
            </div>
          )
        }
      >
        {inShort(code)}
      </Reply>,
    )
    if (code === 'sign-in-first') enter()
  }
  /** Says whether it was about those. Everything else is their own answer, and then these have done their job. */
  const toOffers = (words: string) => {
    const now = offers.current?.at === path ? offers.current : undefined
    if (now) {
      const { got, asked, was } = now,
        at = whichOffered(
          words,
          namesOf(got).map((says) => ({ says })),
        )
      if (at !== undefined) {
        if (got.is === 'choose') void offer({ ...asked, to: got.to[at]! })
        else pick(got.offered[at]!)
        return true
      }
      if (saidToCard(words) === 'send') {
        showOffers(got, asked, say, was)
        tell({ words: 'Pick one first.' })
        return true
      }
      offers.current = undefined
    }
    return false
  }
  /** What the camera says meanwhile: which one is which. */
  const saysWhich = () => (offers.current?.at === path ? <Names of={namesOf(offers.current.got)} /> : undefined)
  /** "What should I say?", in any of the usual ways. With a letter from before in front of them, that's its other answers. */
  const asksAgain = async (words: string) => {
    if (!asksForAnswers(words)) return false
    const id = front.current?.letter,
      letter = id ? theDraft(await engine.things.now().catch(() => []), id) : undefined
    if (!active.current || here.current !== path) return true
    const got = letter && othersOf(letter)
    if (got) showOffers(got, undefined, say, letter)
    else void offer(undefined, words)
    return true
  }

  const { signIt, showThem } = useSignsTo({
    path,
    showing,
    about,
    signs,
    say,
    show: (answer) => speaks().show(answer),
    keep: (...with_) => keep(...with_),
  })

  const keep: Keep = async (
    words,
    { signed, typed = false, wants, isSafe = false, recover, example = false, as = newJob() } = {},
  ) => {
    // A pressed, read-only example is already a complete request. Never run
    // the writer, a matching shortcut or a retry without the account stamp.
    if (typeof example === 'object') {
      if (!active.current) return
      const { mine, isWanted, show } = speaks()
      show(<Reply small="Looking it up">{words}</Reply>)
      looking(mine)
      try {
        const id = await begin(engine, words, { example })
        if (!active.current || turn.current !== mine || !isWanted() || here.current !== path) return
        toFront.putJob(id)
        toFront.showJob(id)
      } catch (error) {
        show(<Reply done={() => say(null)}>{asFault(error).says}</Reply>)
      } finally {
        if (active.current) looking((current) => (current === mine ? undefined : current))
      }
      return
    }
    // Before anything else. It needs no internet, and it's kept nowhere.
    const danger = wants || isSafe ? undefined : inDanger(words, toFront.hasAsked())
    if (danger) {
      speaks()
      say(
        <InDanger
          key={turn.current}
          danger={danger}
          isPhone={engine.phone.isPhone()}
          notIt={() => void keep(words, { signed, typed, isSafe: true, as })}
          done={() => say(null)}
        />,
      )
      if (engine.phone.isPhone()) openPhone(danger)
      return
    }
    if (refusesMemory(words)) {
      tell({ words: NO_SECRETS })
      return
    }
    signs.saidBy(Boolean(signed))
    // A plain order is done at once, and nobody has to think about it. What they began by pressing, or what's about something they gave, was no order.
    if (!wants && !isSafe && !showing.forQuestion() && !about.now) {
      const around = { inKakite: true, hears: Boolean(front.current ?? signs.shown) } as const
      if ((await engine.say.say(words, around, showsInWindow(words, say, tell))).isTaken) return
      if (!active.current) return
    }
    // "Again" and "slower" are for whoever is signing to them, unless something is on its way out: then "stop" is for that.
    if (
      !example &&
      !wants &&
      !front.current?.counts &&
      signs.heard(words, { signed, isAbout: Boolean(showing.now.given ?? about.now) })
    )
      return
    if (!wants && asksToSign(words)) return signIt(words)
    const learns = wants ? undefined : asksToShow(words)
    if (learns) return showThem(learns)
    if (!example && !wants && (toOffers(words) || (await asksAgain(words)))) return
    if (!active.current) return
    const { mine, isWanted, show } = speaks()
    // With a picture in front of them it's about that, until they put it away.
    const standalone = example || wants === 'words'
    const there = standalone ? undefined : showing.forQuestion(),
      selected = there || standalone ? undefined : about.now,
      before = answered.current
    // A letter that lies there is meant before that, but only by the few words that are for it.
    if (
      !example &&
      !wants &&
      !selected &&
      !there &&
      (toFront.toWhatWaits(words, signed, show) || (await toLastLetter(words, show)))
    )
      return
    if (!active.current) return
    // Something waited for a yes, and this could have been one that was read wrong.
    const couldBeYes =
      Boolean(signed) &&
      words.trim().split(/\s+/).length <= A_FEW_WORDS &&
      Boolean(front.current && !front.current.over && !front.current.letter)
    const card = example || wants || there || selected ? undefined : front.current?.card
    const job = toFront.forJob(signed, undefined, example)
    setIsWriting(true)
    if (there || selected) signs.soon()
    showing.stopWaiting()
    showing.setIsLooking(Boolean(there))
    show(there ? <Reply small="Looking at it">{words}</Reply> : <YourWords words={words} isRead />)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const stillHere = engine.me.whileHere()
    const saving = save(note),
      begins = (first: Promise<unknown>) =>
        make({
          engine,
          save,
          note,
          signed: note.words,
          how: {
            ...(typed && { tidy: 'nothing' as const }),
            ...(wants && { wants }),
            ...(!wants && !there && job.doing),
            ...there?.how,
            ...(selected && {
              selected: { words: selected.words, canChange: false },
              ...(before?.of === selected.words &&
                before.at === about.here && { answered: { asked: before.asked, said: before.said } }),
            }),
          },
          first,
          isWanted,
          card,
          front: job.front,
          typed: Boolean(typed),
          begin: job.begin,
          as,
          ...(wants !== 'words' && { look: async () => there?.sees ?? { unseen: 'picture' as const } }),
          isAboutScreen: Boolean(there),
        })
    const changeCard = async (to: string) => {
      const waits = front.current?.card
      if (waits) await waits.change(to).catch(() => {})
      else tell({ words: 'That one isn’t waiting any more.' })
      say(null)
    }
    const meantSend = () => {
      void save(asDeleted(note)).catch(() => {})
      void keep('Send', { typed: true })
    }
    const settled = ({ written, unseen, job: began, why }: Made) => {
      if (!active.current) return
      if (began) toFront.putJob(began)
      // There's nothing to sign back. Somebody else can have the line.
      if (written?.is !== 'answer' && !began) leavePlace()
      if (turn.current !== mine) return
      if (why === 'sign-in-first') enter()
      setIsWriting(false)
      showing.setIsLooking(false)
      if (!isWanted()) return
      if (selected && written?.is === 'answer')
        answered.current = { at: about.here, of: selected.words, asked: words, said: written.english ?? written.words }
      // It's dealt with. "Shorter" is about what I just made, then.
      else if (selected && written) about.drop()
      if (there && written) showing.land(words, there.sees, written)
      if (unseen) showing.waitFor(() => void keep(words, { signed, typed }))
    }
    const making = begins(saving)
    void making.then(settled)
    const kept = (person?: Person, now = making) =>
      show(
        <Result
          key={note.id}
          note={note}
          typed={typed}
          making={now}
          signed={signed}
          person={person}
          hadPicture={Boolean(there)}
          enter={enter}
          keep={keep}
          changeCard={changeCard}
          goes={goesWith(signed)}
          {...(couldBeYes && { more: [{ says: 'I meant “send”', does: meantSend }] })}
          done={() => {
            stop()
            say(null)
          }}
        />,
      )
    try {
      const person = await saving
      kept(person)
      // An answer is there to be read. It says itself that they sign in next, and the next question brings them there.
      if (person?.guest && person.worked === FREE_BEFORE_SIGN_IN)
        void making.then((made) => {
          if (turn.current === mine && !isAboutPicture(made, Boolean(there)))
            setTimeout(() => {
              if (turn.current === mine && isWanted() && here.current === path) enter()
            }, SEE_IT_FIRST_MS)
        })
    } catch (error) {
      const fault = asFault(error),
        close = () => {
          stop()
          say(null)
        }
      /** It's with us now. Only what couldn't be done before is done, and it's the same note, so nothing is there twice. */
      const goOn = () => {
          void engine.wishes.over(note.id)
          void making.then((first) => {
            if (!isWanted()) return
            if (!first.why) return kept(engine.me.person())
            setIsWriting(true)
            const again = begins(Promise.resolve())
            void again.then(settled)
            kept(engine.me.person(), again)
          })
        },
        leave = () => {
          void engine.wishes.over(note.id)
          close()
        }
      // A text they saved is on this device. That works without internet too.
      if (fault.code !== 'sign-in-first' && (await making.then(({ told, written }) => told || written?.is === 'saved')))
        return kept()
      if (!active.current || !stillHere()) return
      recover?.()
      // What was selected or shown to it is only here for as long as this page is.
      if (fault.code !== 'sign-in-first' && !there && !selected && !wants)
        void engine.wishes.add({
          id: note.id,
          as,
          words: note.words,
          at: note.madeAt,
          ...(typed && { typed }),
          owner: ownerOf(engine.me.person()),
        })
      if (turn.current !== mine || !isWanted()) return
      show(
        there && fault.code !== 'sign-in-first' ? (
          <Seen made={{ note, why: fault.code }} asked={words} keep={keep} done={() => say(null)} />
        ) : fault.code === 'sign-in-first' ? (
          <Reply small={words}>
            <Own>{fault.says}</Own>
          </Reply>
        ) : (
          <UntilSent
            note={note}
            why={fault.code}
            goOn={goOn}
            late={() => show(<SentLate note={note} goOn={goOn} />)}
            done={leave}
          />
        ),
      )
      if (fault.code === 'sign-in-first') enter()
    }
  }
  return {
    keep,
    stop,
    isWriting: isWriting || lookup !== undefined,
    toFront,
    offer,
    saysWhich,
  }
}
