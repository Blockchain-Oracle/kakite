// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import { newJob } from '@kakite/core/jobs'
import {
  asksForAnswers,
  asksForVoice,
  whichOffered,
  type Answers,
  type Offered,
  type ToAnswer,
} from '@kakite/core/answering'
import { gapsIn, saidToCard, saidToGap } from '@kakite/core/cards'
import { refusesMemory, NO_SECRETS } from '@kakite/core/memory'
import { inDanger } from '@kakite/core/danger'
import { asFault, Fault, FAULTS } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { leavePlace } from '@kakite/core/signing/place'
import { addressOf, whereIs } from '@kakite/core/places'
import { PLACES_SAY } from '@kakite/core/signing/own'
import { asksForAll, asksToSign } from '@kakite/core/signing/to-sign'
import { asksToShow, withName } from '@kakite/core/talk/phrases'
import { newNote, nextOf, type Body, type Change } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { thingsNow, useSave, ownerOf } from '../data/things.ts'
import { wish, wishOver } from '../data/wishes.ts'
import { Reply } from '../parts/reply.tsx'
import { useEnter } from './enter.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { answersTo, asLetter, lookUp, othersOf } from '../data/answering.ts'
import { giveOut, type Gave } from '../data/give-out.ts'
import { isWithGuests } from '../data/link-talk.ts'
import { nameNow, personNow, whileHere } from '../data/me.ts'
import { isPhone } from '../data/phone.ts'
import { lesson } from '../data/phrases.ts'
import { asDeleted, asWent, isDraft, make, makeAgain, theDraft, withWords, type Made } from '../data/making.ts'
import { Names, namesOf, ToPick } from './answers.tsx'
import { InDanger, openPhone } from './danger.tsx'
import { begin } from '../data/jobs.ts'
import { saidAbout, useFront } from './front.tsx'
import { saysOpen } from './gaps.tsx'
import { WrittenResult } from './written-result.tsx'
import { SentLate, UntilSent } from './until-sent.tsx'
import { Give, inShort, isAboutPicture, Seen } from './seen.tsx'
import type { Selecting } from './about.tsx'
import { useNote } from './note.tsx'
import type { InFront, Keep } from './shape-context.ts'
import { ALL_IT_SAYS, Own, WHAT_IT_SAYS, type Meant, type Signs } from './signer.tsx'
import type { Signed } from './signing/signed.ts'
import type { Showing } from './showing.tsx'
import { isTalking } from '../data/talk.ts'
import { sendsVoice } from './voiced.tsx'

/** Long enough to see that it's done, before being asked who you are. */
const SEE_IT_FIRST_MS = 1_600
/** "Send the message" once came back as nine words about something else. */
const A_FEW_WORDS = 12
/** What pressing the button is the same as. */
export const WHAT_TO_SAY = 'What should I say?'

/** With nothing on it that could be meant, it's what the page is for. */
const THE_PAGE = /\b(?:page|place|screen)\b/i

function usePaperRef<T extends { at: string }>(path: string) {
  const ref = useRef<T>(undefined)
  useLayoutEffect(() => {
    if (ref.current?.at !== path) ref.current = undefined
  }, [path])
  return ref
}

export function useKeep(
  say: (answer: ReactNode) => void,
  path: string,
  showing: Showing,
  about: Selecting,
  front: RefObject<InFront | undefined>,
  signs: Signs & { /** What "sign this to me" is about, when nothing is selected. */ meant: () => Meant | undefined },
) {
  const client = useQueryClient()
  const save = useSave()
  const enter = useEnter()
  const tell = useNote(),
    { go } = useWhere()
  /** Only the last one speaks, and only while they're still here. */
  const turn = useRef(0),
    here = useRef(path)
  /** Up to this one, they pressed Escape. Then what they told Kakite to do doesn't happen, and nothing is said about it. */
  const stopped = useRef(0),
    stop = () => {
      stopped.current = turn.current
      shown.current = undefined
      offers.current = undefined
      toFront.notYet()
    }
  const [isWriting, setIsWriting] = useState(false)
  const [lookup, looking] = useState<number>()
  /** The letter Kakite made and still shows, or showed until they pressed the hand to say something about it. */
  const shown = usePaperRef<{ id: string; at: string; mark: Change['mark'] }>(path)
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

  const visible = (note: Change) => {
    if (here.current !== path) return
    if (isDraft(note)) shown.current = { id: note.id, at: path, mark: note.mark }
    else if (shown.current?.id === note.id) shown.current = undefined
  }
  const letterIn = (
    making: Promise<Made>,
    note: Change,
    { gave, asVoice, said }: { gave?: Gave; asVoice?: boolean; said?: { words: string; signed: Signed } } = {},
  ) => (
    <WrittenResult
      visible={visible}
      key={`${note.id} ${turn.current}`}
      note={note}
      typed
      making={making}
      person={undefined}
      hadPicture={false}
      enter={enter}
      keep={keep}
      {...(gave && { gave })}
      {...(asVoice && { asVoice })}
      {...(said && { said })}
      others={(was, got) => showOffers(got, undefined, say, was)}
      done={() => say(null)}
    />
  )
  const putAway = (note: Change) =>
    void save(note).catch((error) => {
      const { code, says } = asFault(error)
      if (code === 'sign-in-first') enter()
      else tell({ words: says })
    })
  /** The last letter is in front of them too, also when it's only a draft. */
  const toDraft = async (
    words: string,
    signed: Signed | undefined,
    show: (answer: ReactNode) => void,
    isSeeing = false,
  ) => {
    const { what, exactly } = saidAbout(words, signed, front.current?.over ?? false),
      said = exactly ? undefined : signed
    const target = shown.current?.at === path ? shown.current : undefined
    const letter = target?.id
    if (isSeeing && !letter) return false
    const draft = theDraft(await thingsNow(client).catch(() => []), letter),
      isShown = draft?.id === letter
    if (!active.current || here.current !== path || target !== shown.current) return true
    if (target && (!draft || draft.mark !== target.mark)) {
      tell({ words: 'That draft changed. Open it again to check it.' })
      return true
    }
    if (!draft) return false
    const { english, language } = draft.body as Body<'note'>,
      its = english ?? draft.words,
      [gap] = gapsIn({ words: its }),
      to = gap && isShown ? saidToGap(its, gap, words) : undefined
    if (to && !to.words) {
      show(letterIn(Promise.resolve({ note: draft }), draft))
      tell({ words: to.says })
      return true
    }
    if (to?.words) {
      // The sentence round it may be another one in that language, so it's written there anew.
      const making = language
        ? makeAgain({ client, save, note: draft, from: to.words, signed: its, how: { tidy: 'little', language } })
        : Promise.resolve<Made>({ note: withWords(draft, to.words, its), was: draft })
      if (!language) void making.then(({ note }) => putAway(note))
      show(letterIn(making, draft))
      return true
    }
    if (isShown && asksForVoice(words)) {
      show(letterIn(Promise.resolve({ note: draft }), draft, { asVoice: true }))
      return true
    }
    if (!what || (!exactly && !isShown)) return false
    if (what === 'send' && gap) {
      show(letterIn(Promise.resolve({ note: draft }), draft))
      tell({ words: saysOpen(gap) })
    } else if (what === 'send' && !sendsVoice(draft.id)) {
      const gave = await giveOut(draft.words),
        note = gave === 'given' ? asWent(draft, 'given') : draft
      if (note !== draft) void save(note).catch(() => {})
      show(letterIn(Promise.resolve({ note }), note, { gave, ...(said && { said: { words, signed: said } }) }))
    }
    if (what === 'back') show(toFront.orKeep('Nothing went out. It waits on Home.', words, said))
    if (what === 'drop') {
      const gone = asDeleted(draft)
      void save(gone).catch(() => {})
      show(null)
      tell({
        words: 'Deleted',
        undo: () => void save(nextOf(gone, { words: draft.words, body: draft.body, gone: false })).catch(() => {}),
      })
    }
    return true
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
    shown.current = { id: note.id, at: path, mark: note.mark }
    say(letterIn(Promise.resolve(made), note))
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
      const { id, found: comes } = await lookUp(client, asked)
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
    const got = await answersTo(client, asked).catch(asFault)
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
    const target = shown.current
    const letter = target?.at === path ? theDraft(await thingsNow(client).catch(() => []), target.id) : undefined
    if (!active.current || here.current !== path || target !== shown.current) return true
    const got = letter && othersOf(letter)
    if (target && letter?.mark !== target.mark) tell({ words: 'That draft changed. Open it again to check it.' })
    else if (got && letter) showOffers(got, undefined, say, letter)
    else void offer(undefined, words)
    return true
  }

  /* ---------- "sign this to me" ---------- */

  /** What they selected, or else what lies there: an answer, a letter, a card. A picture is read first, and what it says is signed. */
  const signIt = (words: string) => {
    const picture = showing.forQuestion(),
      selected = about.now?.words,
      it = picture ? undefined : selected ? { words: selected } : signs.meant()
    if (picture) {
      const isAll = asksForAll(words)
      signs.wants(isAll)
      return void keep(isAll ? ALL_IT_SAYS : WHAT_IT_SAYS, { typed: true })
    }
    if (it) return void signs.signTo(it.words, it.how)
    if (THE_PAGE.test(words)) return void signs.signTo(PLACES_SAY[whereIs(path)?.place ?? 'home'])
    const { show } = speaks()
    showing.stopWaiting()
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
        <Own>Show me what, and I’ll sign it.</Own>
      </Reply>,
    )
    showing.waitFor(() => signIt(words))
  }

  /** "Show me how to sign library", and "show them how to sign thank you". */
  const showThem = ({ who, words }: NonNullable<ReturnType<typeof asksToShow>>) => {
    const its = withName(words, nameNow(client))
    if (who === 'me') return void signs.signTo(its)
    if (isWithGuests()) return tell({ words: 'That works when they sit in front of you.' })
    if (isTalking()) lesson.set(its)
    else go(addressOf('in-person', 'show', its))
  }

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
        const id = await begin(client, words, { example })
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
          isPhone={isPhone()}
          notIt={() => void keep(words, { signed, typed, isSafe: true, as })}
          done={() => say(null)}
        />,
      )
      if (isPhone()) openPhone(danger)
      return
    }
    if (refusesMemory(words)) {
      tell({ words: NO_SECRETS })
      return
    }
    signs.saidBy(Boolean(signed))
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
      ((!there && toFront.toWhatWaits(words, signed, show)) || (await toDraft(words, signed, show, Boolean(there))))
    )
      return
    if (!active.current) return
    // Something waited for a yes, and this could have been one that was read wrong.
    const couldBeYes =
      Boolean(signed) &&
      words.trim().split(/\s+/).length <= A_FEW_WORDS &&
      (front.current ? !front.current.over : shown.current?.at === path)
    const card = example || wants || there || selected ? undefined : front.current?.card
    const job = toFront.forJob(signed, undefined, example)
    setIsWriting(true)
    if (there || selected) signs.soon()
    showing.stopWaiting()
    showing.setIsLooking(Boolean(there))
    show(<Reply small={there ? 'Looking at it' : typed ? 'Keeping it' : 'Writing it'}>{words}</Reply>)
    const note = newNote(words)
    // Both at once, so nobody waits twice. What you typed is yours to the letter: it's only written out when you ask for that.
    const stillHere = whileHere()
    const saving = save(note),
      begins = (first: Promise<unknown>) =>
        make({
          client,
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
    const settled = ({ note: got, written, unseen, job: began, why }: Made) => {
      if (!active.current) return
      if (began) toFront.putJob(began)
      // There's nothing to sign back. Somebody else can have the line.
      if (written?.is !== 'answer' && !began) leavePlace()
      if (turn.current !== mine) return
      if (why === 'sign-in-first') enter()
      if (isDraft(got)) shown.current = { id: got.id, at: path, mark: got.mark }
      else if (!couldBeYes) shown.current = undefined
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
        <WrittenResult
          visible={visible}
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
          others={(was, got) => showOffers(got, undefined, say, was)}
          meantSend={couldBeYes ? meantSend : undefined}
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
          void wishOver(client, note.id)
          void making.then((first) => {
            if (!isWanted()) return
            if (!first.why) return kept(personNow(client))
            setIsWriting(true)
            const again = begins(Promise.resolve())
            void again.then(settled)
            kept(personNow(client), again)
          })
        },
        leave = () => {
          void wishOver(client, note.id)
          close()
        }
      // A text they saved is on this device. That works without internet too.
      if (fault.code !== 'sign-in-first' && (await making.then(({ told, written }) => told || written?.is === 'saved')))
        return kept()
      if (!active.current || !stillHere()) return
      recover?.()
      // What was selected or shown to it is only here for as long as this page is.
      if (fault.code !== 'sign-in-first' && !there && !selected && !wants)
        void wish(client, {
          id: note.id,
          as,
          words: note.words,
          at: note.madeAt,
          ...(typed && { typed }),
          owner: ownerOf(personNow(client)),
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
            late={() => show(<SentLate note={note} goOn={goOn} done={leave} />)}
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
    currentDraft: () => shown.current,
    isWriting: isWriting || lookup !== undefined,
    toFront,
    offer,
    saysWhich,
  }
}
