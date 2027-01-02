// Whoever signs to you. There's one, wherever you are: at the notch or in the window. What it's about can be anything with words in it.
import { asFault, Fault, FAULTS } from '@kakite/core/faults'
import { saysYes } from '@kakite/core/kept/job'
import { languageName } from '@kakite/core/languages'
import { forgetSigned } from '@kakite/core/signing/kept-signs'
import { getPlace, leavePlace } from '@kakite/core/signing/place'
import { looksEnglish } from '@kakite/core/signing/shorter'
import { newSigner, type OpenSigner } from '@kakite/core/signing/signer'
import type { SignerPress } from '@kakite/core/signing/to-press'
import { isShort, partsOf, saidToSigner, whoGetsIt } from '@kakite/core/signing/to-sign'
import { newStore } from '@kakite/core/store'
import type { Engine } from './engine.ts'
import { giveLink } from './links.ts'
import { sharesSigner } from './shares.ts'
import type { Signed } from './signed.ts'

/** The same thing going wrong again and again is signed once in a while, and always written. */
const SAID_LATELY_MS = 60_000
/** One of Kakite's own lines this long after they signed isn't about that any more. */
const ANSWERS_WITHIN_MS = 60_000

/** "Again" twice as quickly as this is the sentence before. */
const TWICE_WITHIN_MS = 2_500

/** Said beside a short version that lost one. */
export const LOST_NOT = 'It says “not” somewhere, and this doesn’t.'

export type Shown = {
  id: number
  /** Where it's seen: at the notch, or in Kakite's window. */
  page: Document
  /** What it's about, all of it. */
  of: string
  signer?: OpenSigner
  is: 'all' | 'short'
  /** What they should know about it: that it's all of it, or that a "not" is missing. */
  says?: string
  /** The language it was in, when it was another one. */ from?: string
  fault?: Fault
  byItself: boolean
  /** Their own words, signed back to them before they go. */ isMine?: boolean | undefined
  /** Where its words stand on their screen, in another app. */ lies?: Lies | undefined
  /** They pressed Stop, and nobody stands there any more. What goes on with it can be pressed for a while. */ isHeld?: boolean
  /** Kakite's own line, on a film that came with the app. `lost`: it didn't open. */
  isOwn?: { lost: () => void }
  link?: Link
  /** What they said last was signed, so their hands are free, and the camera waits for them. */
  isAnswerToSigning?: boolean
}
/** They selected it there, or it's the long letter Kakite found when the window opened. */
export type Lies = 'selected' | 'letter'
/** For somebody else who signs. It's named once, so trying again never makes a second one. */
export type Link = {
  id: string
  is: 'asks' | 'making' | 'made'
  /** They signed a yes, and that's being read once more. */ isRereading?: boolean
  /** They said who gets it. */ to?: string | undefined
  address?: string
  fault?: Fault
}
export type How = {
  /** With a button, and not in signs. */ isPressed?: boolean
  /** Nobody asked: Kakite answers in signs, because that's their way. */ byItself?: boolean
  /** All of it, and not the short version. */ whole?: boolean | undefined
  /** Never made short: they want to know what exactly goes out. */ isMine?: boolean | undefined
  lies?: Lies | undefined
}
/** The place on the screen that asks for it. */
type Here = { page: Document; /** For the short line at the bottom. */ tell: (its: { words: string }) => void }

export function newTheSigner(engine: Engine) {
  const shown = newStore<Shown | undefined>(undefined),
    { now } = shown
  let turn = 0,
    share: { of: number; its: ReturnType<typeof sharesSigner> } | undefined
  /** There's one signer for everything. So this takes turns with a talk that's on, and with what plays. */
  const takesTurns = (next: Shown | undefined) => {
    const isOn = next && (next.signer || !next.fault)
    if (share && (!isOn || share.of !== next.id)) {
      const { its } = share
      share = undefined
      its.ends()
    }
    if (!isOn) return
    share ??= {
      of: next.id,
      its: sharesSigner(engine, {
        id: `mine:${next.id}`,
        // Kakite's own line comes with the app, and nobody asked for it.
        ...(next.isOwn ? { why: 'answer', film: true, otherwise: 'drop' } : { why: 'asked', otherwise: 'wait' }),
        lost: () => {
          if (now()?.id === next.id && !now()?.link) close()
        },
      }),
    }
    share.its.with(next.signer)
  }
  const put = (next: Shown | undefined) => {
    if (now()?.signer !== next?.signer) now()?.signer?.close()
    shown.set(
      next && {
        ...next,
        isAnswerToSigning: bySigning !== undefined && (!next.isOwn || Date.now() - bySigning < ANSWERS_WITHIN_MS),
      },
    )
    takesTurns(shown.now())
  }
  /** When they signed the last thing. Nothing when they typed it, or pressed something: then their hands are there. */
  let bySigning: number | undefined
  const saidBy = (signed: boolean) => {
    bySigning = signed ? Date.now() : undefined
    put(now())
  }
  /** What they stopped with what they've just said, and how much of it had been signed by then, in percent. */
  let cut: { of: string; seen: number } | undefined
  /** Slower, until they say so again, close Kakite, or choose another speed in You. */
  let pace: { is: boolean; usual: boolean } | undefined
  const isSlower = () => {
    const { slower } = engine.me.ways()
    return pace?.usual === slower ? pace.is : slower
  }
  /** What was signed by itself already. Opened again, it isn't said again. */
  const said = new Set<string>()
  const lately = new Map<string, number>()
  // Whoever sits here next sees nothing of theirs, and can't play it again either.
  engine.whileOn(() =>
    engine.me.whenLeft(() => {
      turn += 1
      put(undefined)
      leavePlace()
      forgetSigned()
      said.clear()
      cut = pace = undefined
    }),
  )

  const signTo = async (
    { page, tell }: Here,
    words: string,
    { byItself = false, isPressed = false, isMine, lies, whole = isMine ?? (byItself && wantsAll) }: How = {},
  ) => {
    const mine = (turn += 1),
      { signer, answers } = engine.me.ways(),
      about = { id: mine, page, of: words, byItself, isMine, lies },
      parts = partsOf(words)
    if (byItself && answers === 'words' && !isAsked) {
      leavePlace()
      return
    }
    isAsked = false
    wantsAll = false
    if (isPressed) saidBy(false)
    if (!parts.length) {
      if (!byItself) tell({ words: FAULTS['nothing-to-sign'].says })
      return
    }
    const server = engine.signing.lineServer()
    const start = (what: typeof parts, more: Pick<Shown, 'is' | 'says' | 'from'>) => {
      if (turn === mine)
        put({
          ...about,
          signer: newSigner({
            line: server,
            film: (part, gone) => server.film(what[part]!.signs, signer, gone),
            own: (part) => engine.ownFilms.of(what[part]!.signs, signer),
            signer,
            parts: what,
            slower: isSlower(),
          }),
          ...more,
        })
    }
    const isEnglish = looksEnglish(words),
      /** A short text in another language is only put into English. */ isWhole = whole || isShort(parts)
    if (isEnglish && isWhole) return start(parts, { is: 'all' })
    const waits: Shown = { ...about, is: isWhole ? 'all' : 'short' }
    put(waits)
    getPlace(server, signer)
    try {
      const { words: made, language, tried, lostNot } = await engine.signs.shorten({ words, whole: isWhole }),
        says = tried ? 'Something in it gave me orders. I only listen to you.' : lostNot && LOST_NOT
      start(partsOf(made), {
        is: waits.is,
        ...(language && { from: languageName(language) }),
        ...(says && { says }),
      })
    } catch (error) {
      if (turn !== mine) return
      if (isEnglish) start(parts, { is: 'all', says: 'I can’t make it short right now, so this is all of it.' })
      else {
        leavePlace()
        put({ ...waits, fault: asFault(error) })
      }
    }
  }
  const close = () => {
    turn += 1
    put(undefined)
  }
  /** Kakite says this itself. It's signed when that's their way, nobody else is signing, and there's a film of it: nobody pays for what's the same for everybody. */
  const own = ({ page }: Here, words: string, lost: () => void = () => {}) => {
    const { signer, answers } = engine.me.ways(),
      it = now(),
      isFree = !it || it.isOwn || (it.signer?.now.phase === 'done' && !it.link && !it.isMine)
    if (
      answers === 'words' ||
      !isFree ||
      !engine.ownFilms.hasAll(words, signer) ||
      Date.now() - (lately.get(words) ?? 0) < SAID_LATELY_MS
    )
      return false
    lately.set(words, Date.now())
    const parts = partsOf(words)
    turn += 1
    // The line that was opened for an answer: there won't be one.
    leavePlace()
    put({
      id: turn,
      page,
      of: words,
      byItself: true,
      isOwn: { lost },
      is: 'all',
      signer: newSigner({
        film: () => Promise.reject(new Fault('cant-show-signer')),
        own: (part) => engine.ownFilms.of(parts[part]!.signs, signer),
        signer,
        parts,
        slower: isSlower(),
      }),
    })
    return true
  }
  const setLink = (link: Link | undefined) => {
    const it = now()
    if (!it) return
    const { link: _, ...rest } = it
    put(link ? { ...rest, link } : rest)
  }
  const askLink = (to?: string) => {
    now()?.signer?.wait()
    setLink({ id: crypto.randomUUID(), is: 'asks', to })
  }
  /** Somebody signs to them right now, or is about to. */
  const isSigning = () => {
    const phase = now()?.signer?.now.phase
    return phase === 'coming' || phase === 'signing'
  }
  /** What was just signed, sentence by sentence. `withAll`: what it was made short from, too. */
  const makeLink = async (withAll: boolean) => {
    const it = now(),
      { id, to } = it?.link ?? {}
    if (!it?.signer || !id || it.link?.is !== 'asks') return
    const still = (link: Link) => {
      if (now()?.link?.id === id) setLink(link)
    }
    setLink({ id, to, is: 'making' })
    try {
      still({
        id,
        to,
        is: 'made',
        address: (
          await giveLink(engine, {
            id,
            words: it.signer.parts.map(({ says }) => says).join('\n'),
            ...(withAll && { of: it.of }),
          })
        ).address,
      })
    } catch (error) {
      still({ id, to, is: 'asks', fault: asFault(error) })
    }
  }
  /** Read once, a yes can be another word. Nothing of theirs gets a link before it was read again and says the same. If it doesn't, the button is still there. */
  const rereadLink = async (id: string, signed: Signed) => {
    const asks = () => {
        const its = now()?.link
        return its?.id === id && its.is === 'asks' ? its : undefined
      },
      link = asks()
    if (link) setLink({ ...link, isRereading: true })
    const again = await signed.makeSure().catch(() => ''),
      still = asks()
    if (still?.isRereading) {
      if (saysYes(again)) void makeLink(false)
      else setLink({ id, is: 'asks', to: still.to })
    }
  }
  let againAt = -Infinity
  /** One of the few words that stand beside whoever signs, pressed or signed. */
  const press = (here: Here, is: SignerPress) => {
    const it = now()
    if (!it) return
    const { signer, of, isMine, lies } = it
    if (is === 'stop') {
      if (!signer) return close()
      signer.wait()
      return put({ ...it, isHeld: true })
    }
    if (is === 'all') return void signTo(here, of, { whole: true, isMine, lies })
    if (is === 'bigger' || is === 'smaller') engine.signs.put({ size: is === 'bigger' ? 'big' : 'middle' })
    if (is === 'again' && (!signer || signer.now.phase === 'words')) {
      // Nobody came. The same once more.
      if (signer) signer.tryAgain()
      else void signTo(here, of, { whole: it.is === 'all', isMine, lies })
      return
    }
    if (!signer) return
    if (it.isHeld) put({ ...it, isHeld: false })
    if (is === 'slower' || is === 'usual') {
      pace = { is: is === 'slower', usual: engine.me.ways().slower }
      signer.slower(pace.is)
    }
    if (is === 'again') {
      const isTwice = Date.now() - againAt < TWICE_WITHIN_MS
      againAt = Date.now()
      if (isTwice) signer.back()
      else signer.again()
    } else if (signer.now.phase === 'done') signer.again()
    else signer.goOn()
  }
  /** They asked for the next answer in signs, also when that isn't their usual way. `all`: and nothing of it left out. */
  let isAsked = false,
    wantsAll = false
  const wants = (all = false) => {
    isAsked = true
    wantsAll = all
    getPlace(engine.signing.lineServer(), engine.me.ways().signer)
  }
  /** Something will be answered, and that takes a moment to think about. Until then the line is there. */
  const soon = () => {
    const { signer, answers } = engine.me.ways()
    if (answers !== 'words') getPlace(engine.signing.lineServer(), signer)
  }

  const seen = (words: string | undefined) => (cut && cut.of === words ? cut.seen : undefined)
  /** Says whether it was for whoever is signing. Anything else begins something new, and then they've finished. `isAbout`: a picture or a text of somebody else's is in front of them, and what's signed is only what I said about that. */
  const heard = (
    here: Here,
    words: string,
    { signed, isAbout = false }: { signed?: Signed | undefined; isAbout?: boolean } = {},
  ) => {
    const it = now(),
      what = saidToSigner(words)
    cut =
      it?.signer && !it.isOwn && !['done', 'words'].includes(it.signer.now.phase)
        ? { of: it.of, seen: Math.round((100 * it.signer.now.at) / it.signer.parts.length) }
        : undefined
    if (!it) return false
    if (it.link?.is === 'asks' && saysYes(words)) {
      if (signed) void rereadLink(it.link.id, signed)
      else void makeLink(false)
      return true
    }
    if (it.link && what === 'stop') {
      setLink(undefined)
      return true
    }
    if (!what || !it.signer) {
      close()
      return what === 'stop'
    }
    if (what === 'link') {
      askLink(whoGetsIt(words))
      return true
    }
    if (it.link) setLink(undefined)
    // They've seen all I said, so they mean all of what it's about.
    if (what === 'all' && isAbout && it.is === 'all') {
      close()
      wants(true)
      return false
    }
    // Nothing more is asked about it. With the button it could have been a slip.
    if (what === 'stop') close()
    else if (what === 'back') it.signer.back()
    else press(here, what === 'wait' ? 'stop' : what)
    return true
  }
  /** Their hands are up, or they've begun to type. Nobody goes on talking then. */
  const holdOn = () => {
    now()?.signer?.wait()
  }
  /** It was only a hand that passed by. */
  const goOn = () => {
    const it = now()
    if (it?.signer?.now.phase === 'waiting' && !it.link && !it.isHeld) it.signer.goOn()
  }

  /** They began something else, and a rule did it at once. What was signed to them by itself is about the thing before, and that's out of the way now. */
  const somethingElse = () => {
    const it = now()
    if (it?.byItself && !it.link) close()
  }

  /** The same for one page. It takes away only what's seen there. */
  function on(place: () => Here) {
    const isMine = () => now()?.page === place().page
    return {
      signTo: (words: string, how?: How) => signTo(place(), words, how),
      own: (words: string, lost?: () => void) => own(place(), words, lost),
      heard: (words: string, how?: Parameters<typeof heard>[2]) => heard(place(), words, how),
      press: (is: SignerPress) => press(place(), is),
      close: () => {
        if (isMine()) close()
      },
      wants,
      soon,
      saidBy,
      seen,
      holdOn,
      goOn,
      isSigning,
      askLink,
      makeLink,
      noLink: () => setLink(undefined),
      /** They went somewhere else with the whole page. */
      leaves() {
        if (!isMine()) return
        turn += 1
        now()?.signer?.close(0)
        shown.set(undefined)
        takesTurns(undefined)
      },
    }
  }
  return { shown, on, said, somethingElse }
}
export type Signs = ReturnType<ReturnType<typeof newTheSigner>['on']> & { shown: Shown | undefined }
