// A sentence at the notch, signed or typed: who takes it, and what becomes of it in the app they're in.
import { asksForAnswers } from '@kakite/core/asking/answers'
import { saidToCard } from '@kakite/core/cards/card'
import { inDanger } from '@kakite/core/help/danger'
import { asFault } from '@kakite/core/faults'
import { refusesMemory } from '@kakite/core/memory/told'
import { NO_SECRETS } from '@kakite/core/memory/never'
import { addressOf } from '@kakite/core/places'
import { inList, type Mark, type Unseen } from '@kakite/core/asking/seeing'
import type { Running } from '@kakite/core/sentence/here'
import { leavePlace } from '@kakite/core/signing/place'
import { asksForAll, asksToDraw, asksToSign } from '@kakite/core/signing/to-sign'
import { asksToShow, withName } from '@kakite/core/kept/phrase'
import { bareName, nameOf, newNote } from '@kakite/core/kept/thing'
import { make } from '@kakite/ui/data/making'
import type { Signed } from '@kakite/ui/engine/signed'
import { WhomToCall } from '@kakite/ui/moments/answer'
import { useFront } from '@kakite/ui/frame/front'
import { aroundFront } from '@kakite/ui/shape'
import { Told, useTellsLine } from '@kakite/ui/moments/remembered'
import { KeptPhrase } from '@kakite/ui/moments/kept'
import { useEngine } from '@kakite/ui/use/provider'
import { ALL_IT_SAYS, useMeant, useSigns, WHAT_IT_SAYS, type Meant } from '@kakite/ui/use/signer'
import { useSave } from '@kakite/ui/use/things'
import { createElement } from 'react'
import type { Selected } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Act } from '@kakite/ui/moments/line'
import type { Answer, Line } from './shown.ts'
import { showsAtNotch } from './shows.ts'
import type { TakeHow } from './take-how.ts'
import { CLOSED, withItsWords } from './under.ts'
import type { Answering } from './use-answers.ts'
import type { Putting } from './use-put.ts'
import type { Seeing } from './use-screen.ts'
import type { Shape } from './use-shape.ts'
import type { Versions } from './use-versions.ts'

/** So long "send it" can still be about what I put in the box. */
const STILL_THERE_MS = 600_000
/** By then the words stand where they were typing. */
const SAYS_LEARNED_AFTER_MS = 1_500
const LAST_WORDS = 'the last words'
/** They press the number, and it's as if they had signed this. */
const THE_ONE = ['The first one.', 'The second one.', 'The third one.', 'The fourth one.', 'The fifth one.']

export function useTake({
  shape,
  putting,
  screen,
  answers,
  versions,
  signs,
  toFront,
  setBegun,
  meant,
}: {
  shape: Shape
  putting: Putting
  screen: Seeing
  answers: Answering
  versions: Versions
  signs: ReturnType<typeof useSigns>
  toFront: ReturnType<typeof useFront>
  setBegun: (change: (all: string[]) => string[]) => void
  meant: ReturnType<typeof useMeant>['meant']
}) {
  const {
    setNow,
    setTop,
    roundRef,
    sessionRef,
    appRef,
    cursorRef,
    glassRef,
    setGlass,
    clearGlass,
    drawRound,
    about,
    answeredRef,
    doneWith,
    show,
    next,
    line,
    meanwhile,
    hang,
    aside,
    frontRef,
    open,
    stay,
    orders,
  } = shape
  const { lastInRef, inserted, put, theirLast, leftToSay, writeInstead, couldNot, learned } = putting
  const { keepIt, notSeen } = screen
  const { showOthers, offer, toOffers, lastPicked, sendsBox } = answers
  const { changed } = versions
  const engine = useEngine()
  const save = useSave()
  const tellsLine = useTellsLine()
  /** "Sign this to me": what they selected, or else what hangs there. With neither it's what's on their screen, which is read first. */
  const signIt = (words: string, selection?: Selected) => {
    const its: Meant | undefined = selection ? { words: selection.words } : meant()
    if (its) {
      stay()
      if (its.reads) return its.reads()
      return void signs.signTo(its.words, its.how)
    }
    const isAll = asksForAll(words)
    signs.wants(isAll)
    void take(isAll ? ALL_IT_SAYS : WHAT_IT_SAYS, { typed: true })
  }
  const showsOf = (words: string, target?: string) =>
    showsAtNotch({
      says: meanwhile,
      hang,
      next,
      look: toFront.showJob,
      begun: (job) => setBegun((all) => [...all, job]),
      instead: writeInstead(words, undefined, target),
    })
  /** A plain order is done at once, and nobody has to think about it. */
  const isPlain = async (words: string, signed: Signed | undefined, target: string | undefined) => {
    const last = lastInRef.current,
      running: Running[] = last && signed ? [{ id: LAST_WORDS, is: 'text', at: last.at, can: ['undo'] }] : [],
      /** A card that hangs there is what "send" is for. */
      isOurs = Boolean(last && Date.now() - last.at < STILL_THERE_MS),
      /** Or the words that lie in the app in front of them. */ lies = engine.box.lies.now() !== undefined,
      box =
        frontRef.current?.seen || (cursorRef.current === 'nowhere' && !lies) ? undefined : { isOurs: isOurs || lies },
      around = {
        running,
        ...aroundFront(frontRef.current, signs.shown),
        ...(box && { box }),
      },
      { isTaken, way } = await engine.say.say(words, around, showsOf(words, target))
    // A password in their own words: as it stands, without a note and without anybody who reads it.
    if (way.is === 'box' && way.does === 'write') {
      await put(words, { target, signed })
      return true
    }
    if (way.is === 'box')
      return sendsBox(words, {
        ours: isOurs ? last?.words : undefined,
        ...(signed && { check: async () => saidToCard(await signed.makeSure(), isOurs || lies) === 'send' }),
      })
    return isTaken || (way.is === 'running' && way.id === LAST_WORDS && inserted.command('undo that', target))
  }
  /** It's kept first, like everywhere. Then it's written out, and goes into the box. */
  const take = async (
    words: string,
    { typed = false, signed, wants, target, about: this_ = target ? undefined : about, sees, as }: TakeHow = {},
  ) => {
    toFront.notYet()
    // Before anything else. It needs no internet, and it's kept nowhere.
    const danger = wants ? undefined : inDanger(words, toFront.hasAsked())
    if (danger) return hang(createElement(WhomToCall, { danger, done: next }))
    if (refusesMemory(words)) return line(NO_SECRETS)
    if (!wants && !sees && !as && !this_ && (await isPlain(words, signed, target))) return
    // "Again" and "slower" are for whoever is signing to them, unless something is on its way out: then "stop" is for that.
    if (
      !wants &&
      !sees &&
      !frontRef.current?.counts &&
      signs.heard(words, { signed, isAbout: Boolean(this_ ?? answeredRef.current) })
    )
      return stay()
    if (signed && !wants && !sees && !frontRef.current && !this_ && (await inserted.command(words, target))) return
    if (!wants && !sees && asksToSign(words)) return signIt(words, this_)
    if (!wants && !sees && asksToDraw(words)) return drawRound()
    const learns = wants || sees ? undefined : asksToShow(words)
    if (learns?.who === 'me') {
      stay()
      return void signs.signTo(withName(learns.words, engine.me.name()))
    }
    // Somebody in front of them wants to see it too, so it's done on the big page.
    if (learns) return open(addressOf('in-person', 'show', learns.words))
    if (!wants && !sees && toOffers(words, target)) return
    if (!wants && asksForAnswers(words)) {
      const last = sees ? undefined : lastPicked()
      return void (last ? showOthers(last, target) : offer({ words, typed, sees, target, selection: this_ }))
    }
    // "Send" is for the card that hangs there, and "stop" for the job.
    if (!wants && !sees && toFront.toWhatWaits(words, signed, aside)) return
    const last = lastInRef.current,
      job = toFront.forJob(signed, last && Date.now() - last.at < STILL_THERE_MS ? last.words : undefined),
      hung = shape.hungRef.current,
      mine = show({ is: 'writing', words }),
      note = newNote(words),
      isRound = glassRef.current?.is === 'round'
    // They never drew round anything, or it wasn't about that.
    if (glassRef.current?.is === 'pen' || (wants === 'words' && isRound)) clearGlass()
    const there = glassRef.current?.is === 'drawing' ? glassRef.current : undefined
    const saving = save(note),
      kept = saving.catch(asFault)
    const selected = this_ && wants !== 'words' ? { words: this_.words, canChange: this_.canChange } : undefined
    // An answer takes a moment to think about, and by then the signer is there.
    if (selected || isRound || sees) signs.soon()
    let hasSeen = false,
      hasTried = false
    const look = async (how: 'words' | 'picture') => {
      hasTried = true
      // By now they may be in another app, with another question. This one isn't about that.
      if (mine !== roundRef.current) return CLOSED
      const seen = await mac
        .ask('look', sees === 'pick' ? sees : how === 'words' && sees ? sees : how, target)
        .catch((): Unseen => ({ unseen: 'nothing' }))
      if (mine !== roundRef.current) return CLOSED
      if ('unseen' in seen) return seen
      hasSeen = true
      setNow({ is: 'writing', words, looksAt: appRef.current })
      return seen
    }
    const commandOnly = typed && !wants
    const made = await make({
      commandOnly,
      engine,
      save,
      note,
      signed: words,
      first: saving,
      isWanted: () => mine === roundRef.current,
      begin: job.begin,
      as,
      front: job.front,
      typed: Boolean(typed),
      hasLast: Boolean(lastInRef.current),
      ...(wants !== 'words' && { look }),
      isAboutScreen: isRound || sees !== undefined,
      how: {
        ...(typed && { tidy: 'nothing' as const }),
        ...(appRef.current && { app: appRef.current }),
        ...(selected && { selected }),
        ...(answeredRef.current && { answered: answeredRef.current }),
        ...(wants && { wants }),
        ...(!wants && job.doing),
        ...((commandOnly || cursorRef.current === 'nowhere') && !selected && { isReading: true }),
        ...(there && { drawn: inList(there.marks) }),
      },
    })
    // There's nothing to sign back. Somebody else can have the line.
    if (made.written?.is !== 'answer' && !made.job) leavePlace()
    if (mine !== roundRef.current) return
    const { written } = made,
      { is, which, name = '', marks = [], stays } = written ?? {},
      final = made.note.words
    const onIt = (mark: Mark) =>
      mark.words ??
      (made.sees && 'pieces' in made.sees && mark.piece !== undefined ? made.sees.pieces[mark.piece]?.words : undefined)
    // It can have gone while I was looking.
    const drawnBefore = stays && glassRef.current?.is === 'drawing' ? glassRef.current : undefined
    // This also takes away the line round what it looked at.
    const { isDrawn, top: moved } = hasSeen
      ? await mac.ask('draw', marks, is === 'draw' ? 'line' : 'card', Boolean(drawnBefore))
      : { isDrawn: false, top: undefined }
    if (moved) setTop(moved)
    if (hasSeen)
      setGlass(
        isDrawn
          ? {
              is: 'drawing',
              marks: [...(drawnBefore?.marks ?? []), ...marks.map((mark) => withItsWords(mark, onIt(mark)))],
              isAsked: is === 'draw' || Boolean(drawnBefore?.isAsked),
            }
          : undefined,
      )
    if (mine !== roundRef.current) return
    if (made.job) {
      doneWith()
      setBegun((all) => [...all, made.job!])
      toFront.putJob(made.job)
      return toFront.showJob(made.job)
    }
    if (made.told) {
      const { told, gone } = made
      // "How did you know that?" is about the card that hangs there. So it stays, with the line under it.
      return told.lines && hung
        ? aside(createElement(Told, { told, words, gone, done: () => aside(undefined) }), hung)
        : hang(createElement(Told, { told, words, gone, done: next }))
    }
    // The third time they wanted it like that. It comes after the words are there.
    if (made.learned)
      setTimeout(() => {
        if (mine === roundRef.current) tellsLine(made.learned!)
      }, SAYS_LEARNED_AFTER_MS)
    if (made.note.kind === 'phrase') return hang(createElement(KeptPhrase, { made, signed: words, done: next }))
    if (made.why && (commandOnly || selected || hasTried || made.notBegun))
      return couldNot(
        made.why,
        made,
        () => void take(words, { typed, wants, target, about: this_, as: made.notBegun, ...(sees && { sees }) }),
        selected ? undefined : words,
        target,
      )
    if (made.unseen) return notSeen(made.unseen, words, typed, target)
    if (is === 'draw') {
      if (!isDrawn)
        return line('It moved while I was looking.', {
          acts: [
            { says: 'Look again', does: () => void take(words, { typed, sees: 'yes', target }), isMain: true },
            ...writeInstead(words, undefined, target),
          ],
          stays: 'long',
        })
      if (written!.words) answeredRef.current = { asked: words, said: written!.words }
      const drew: Line = {
        is: 'line',
        says: written!.words,
        acts: [
          {
            says: 'Take it away',
            does: () => {
              clearGlass()
              next()
            },
          },
          { says: 'Keep it', does: () => void keepIt() },
        ],
        stays: 'long',
        next: written!.tried ? orders : next,
      }
      // "No, the other one" can come at once.
      return void show(sessionRef.current && !written!.tried ? { is: 'signing', stays: true, under: drew } : drew)
    }
    if (is === 'clear') {
      clearGlass()
      return line('Gone.')
    }
    if (is === 'keep') return void keepIt()
    if (is === 'back')
      return line('It’s still the first one.', {
        acts: writeInstead(words, made.gone ? undefined : made.note, target),
        stays: 'long',
      })
    if (is === 'save' || is === 'teach') return learned(made, words)
    if (is === 'answer' || is === 'which') {
      const acts: Act[] =
        is === 'which'
          ? // The numbers stand on their screen, beside what each of them is.
            marks
              .slice(0, THE_ONE.length)
              .map((_, i) => ({ says: String(i + 1), does: () => void take(THE_ONE[i]!, { sees: 'yes' }) }))
          : this_?.canChange && !made.sees
            ? [
                {
                  says: 'Change the words instead',
                  does: () => void take(words, { typed, wants: 'change', target, about: this_ }),
                  isMain: true,
                },
              ]
            : // A question they wanted to ask somebody else is easily taken for one to me.
              made.sees || !this_
              ? writeInstead(words, undefined, target)
              : []
      const answer: Answer = { is: 'answer', asked: words, made, of: this_?.words, acts }
      answeredRef.current = { asked: words, said: written!.english ?? written!.words }
      return void show(sessionRef.current ? { is: 'signing', stays: true, under: answer } : answer)
    }
    // Defense at the only boundary that can put these words into another app.
    if (commandOnly) return line('I couldn’t do that. Try asking another way.', { stays: 'long' })
    if (is === 'saved' && which)
      return line('Which one?', {
        acts: which.map((one) => ({ says: nameOf(one, which), does: () => void put(one.words, { target }) })),
        stays: 'long',
      })
    // Taken for one of these two, it may still have been words.
    if (is === 'saved')
      return put(
        written!.words,
        bareName(name) === bareName(words)
          ? { target }
          : { target, after: () => meanwhile(`${name}.`, { acts: writeInstead(words, undefined, target) }) },
      )
    if (is === 'last')
      return put(theirLast(made.note.id === note.id ? undefined : made.note) ?? final, {
        target,
        after: () => meanwhile('Your last one.', { acts: writeInstead(words, undefined, target) }),
      })
    if (is === 'change') {
      // With something selected they can still have meant the last one: "go back to the first one".
      const { old } = made,
        after = () => changed(made, words, old !== undefined && old.trim() === selected?.words ? this_ : undefined)
      if (!selected || old?.trim() !== selected.words) return put(final, { target, goes: 'ours', old, of: made, after })
      if (!selected.canChange)
        return void show({ is: 'waits', words: final, why: this_?.isCut ? 'tooLong' : 'readOnly' })
      if (this_?.link !== undefined)
        return void show({ is: 'waits', words: final, why: 'link', link: this_.link, old, of: made, after })
      return put(final, { target, goes: 'selected', old, of: made, after })
    }
    // Something there tried to give me orders. What I wrote after reading that goes in when they say so.
    const who = await kept
    if (mine !== roundRef.current) return
    if (written?.tried)
      return void show({
        is: 'waits',
        words: final,
        why: 'orders',
        of: made,
        after: leftToSay({ ...made, written: { ...written, tried: '' } }, who, !typed, signed),
      })
    const instead =
      wants || sees || !(await engine.say.couldBeOrder(words))
        ? undefined
        : () => {
            putting.dropped(made.note)
            void engine.say.doIt(words, showsOf(words, target))
          }
    if (mine !== roundRef.current) return
    await put(final, { target, signed, instead, of: made, after: leftToSay(made, who, !typed, signed) })
  }
  return take
}
