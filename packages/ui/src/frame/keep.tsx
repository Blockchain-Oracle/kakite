// What you signed or typed is kept at once, and then becomes the English you meant. The same in every place.
import { saidToCard } from '@kakite/core/cards/card'
import { inDanger } from '@kakite/core/help/danger'
import { asFault } from '@kakite/core/faults'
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
import { letterGoes } from '../data/letter-goes.ts'
import { make, theDraft, type Made } from '../data/making.ts'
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
import { useEngine } from '../use/provider.tsx'
import { type Meant } from '../use/signer.ts'
import { useSave } from '../use/things.ts'
import type { Selecting } from './about.tsx'
import { WhomToCall } from '../moments/answer.tsx'
import { useEnter } from './enter.tsx'
import { useFront } from './front.tsx'
import { showsInWindow } from './says-done.tsx'
import { isAboutPicture, Seen } from './seen.tsx'
import { aroundFront, type InFront, type Keep } from './shape-context.ts'
import type { Showing } from './showing.tsx'
import { useSignsTo } from './signs-to.tsx'
import { useOffers } from './use-offers.tsx'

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
      offers.stop()
      toFront.notYet()
    }
  const [isWriting, setIsWriting] = useState(false)
  const [lookup, looking] = useState<number>()
  /** The last question about what they selected, so they can go on: "Easier, please." */
  const answered = useRef<{ at: string; of: string; asked: string; said: string }>(undefined)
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
    const { note } = made
    return (
      <Letter
        key={`${note.id} ${turn.current}`}
        made={made}
        first={note.words}
        goes={goesWith(undefined)}
        done={() => say(null)}
        names={offers.namesFor(note)}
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

  const offers = useOffers({
    path,
    front,
    showing,
    about,
    speaks: () => {
      const { mine, isWanted, show } = speaks()
      return { isWanted, isLast: () => turn.current === mine, show }
    },
    say,
    isHere: () => active.current && here.current === path,
    keepsNote: putAway,
    opens: (made) => letterOf(made),
    setIsWriting,
  })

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
    { signed, typed = false, wants, recover, example = false, isOrder, as = newJob() } = {},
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
    const danger = wants ? undefined : inDanger(words, toFront.hasAsked())
    if (danger) {
      speaks()
      say(<WhomToCall key={turn.current} danger={danger} done={() => say(null)} />)
      return
    }
    if (refusesMemory(words)) {
      tell({ words: NO_SECRETS })
      return
    }
    signs.saidBy(Boolean(signed))
    if (isOrder) return engine.say.doIt(words, showsInWindow(words, say, tell))
    // A plain order is done at once, and nobody has to think about it. What they began by pressing, or what's about something they gave, was no order.
    if (!wants && !showing.forQuestion() && !about.now) {
      const around = { inKakite: true, ...aroundFront(front.current, signs.shown) } as const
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
    if (!example && !wants && (offers.toOffers(words) || (await offers.asksAgain(words)))) return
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
          couldBeYes={couldBeYes}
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
    offer: offers.offer,
  }
}
