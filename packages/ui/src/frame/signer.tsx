// Somebody signs to you: they stand on the page, cut out, with the words under them. What it's about can be anything with words in it.
import { FAULTS, Fault, asFault } from '@kakite/core/faults'
import { saysYes } from '@kakite/core/jobs'
import { getPlace, leavePlace } from '@kakite/core/signing/place'
import { looksEnglish } from '@kakite/core/signing/shorter'
import { forgetSigned } from '@kakite/core/signing/kept-signs'
import { newSigner, type OpenSigner } from '@kakite/core/signing/signer'
import { isShort, partsOf, saidToSigner, secondsFor, whoGetsIt } from '@kakite/core/signing/to-sign'
import { languageName } from '@kakite/core/languages'
import { useQueryClient } from '@tanstack/react-query'
import { Captions, CaptionsOff, Send, X } from 'lucide-react'
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as Pressed,
  type ReactNode,
} from 'react'
import { setWays, useMe, useWays, waysNow, whenLeft } from '../data/me.ts'
import { giveLink } from '../data/links.ts'
import { bringOwnFilms, isOnFilm, ownFilm } from '../data/own-films.ts'
import { lineServer } from '../data/signing.ts'
import { setStands, shorten, useStands } from '../data/signs.ts'
import { Button } from '../parts/button.tsx'
import { LinkSheet } from '../parts/link-sheet.tsx'
import { linkName } from '@kakite/core/link/message'
import { Marked } from '../parts/marked.tsx'
import { dragThreshold } from './camera-edge.ts'
import { useEnter } from './enter.tsx'
import { useNote } from './note.tsx'
import type { Signed } from './signing/signed.ts'
import { LOST_NOT } from './talk-people.tsx'

/** Nobody asked for it, so it doesn't stay for longer than they need to say "again". */
const LEAVES_AFTER_MS = 8_000
/** What it says still stands there, with what can be pressed. So they go sooner. */
const OWN_LEAVES_AFTER_MS = 2_500
/** The same thing going wrong again and again is signed once in a while, and always written. */
const SAID_LATELY_MS = 60_000
/** One of Kakite's own lines this long after they signed isn't about that any more. */
const ANSWERS_WITHIN_MS = 60_000
/** After everything they're waiting for. */
const FETCHES_AFTER_MS = 2_000
const lately = new Map<string, number>()

type Shown = {
  id: number
  /** What it's about, all of it. */
  of: string
  signer?: OpenSigner
  is: 'all' | 'short'
  /** What they should know about it: that it's all of it, or that it was in Spanish. */
  says?: string
  fault?: Fault
  byItself: boolean
  mine?: Mine | undefined
  /** Kakite's own line, on a film that came with the app. `lost`: it didn't open. */
  isOwn?: { lost: () => void }
  link?: Link
  /** What they said last was signed, so their hands are free, and the camera waits for them. */
  isAnswerToSigning?: boolean
}
/** Their own words, signed back to them before they go. */
export type Mine = {
  /** Which letter, exactly the way it was then: two to two people can say the same. */ id?: string | undefined
  /** Who gets them. */ to?: string | undefined
  /** "Send" is what they'd do with them next. */ sends?: boolean | undefined
  /** Nothing about them can be changed any more. */ isFixed?: boolean | undefined
}
/** For somebody else who signs. It's named once, so trying again never makes a second one. */
type Link = {
  id: string
  is: 'asks' | 'making' | 'made'
  /** They signed a yes, and that's being read once more. */ isRereading?: boolean
  /** They said who gets it. */ to?: string | undefined
  address?: string
  fault?: Fault
}
type How = {
  /** With a button, and not in signs. */ isPressed?: boolean
  /** Nobody asked: Kakite answers in signs, because that's their way. */ byItself?: boolean
  /** All of it, and not the short version. */ whole?: boolean | undefined
  /** Never made short: they want to know what exactly goes out. */ mine?: Mine | undefined
}
export type Signs = ReturnType<typeof useSigns>

export function useSigns() {
  const client = useQueryClient(),
    tell = useNote(),
    [shown, setShown] = useState<Shown>(),
    now = useRef<Shown>(undefined),
    turn = useRef(0)
  const put = (next: Shown | undefined) => {
    if (now.current?.signer !== next?.signer) now.current?.signer?.close()
    now.current = next && {
      ...next,
      isAnswerToSigning:
        bySigning.current !== undefined && (!next.isOwn || Date.now() - bySigning.current < ANSWERS_WITHIN_MS),
    }
    setShown(now.current)
  }
  /** When they signed the last thing. Nothing when they typed it, or pressed something: then their hands are there. */
  const bySigning = useRef<number>(undefined),
    saidBy = (signed: boolean) => {
      bySigning.current = signed ? Date.now() : undefined
      if (now.current) put(now.current)
    }
  /** What they stopped with what they've just said, and how much of it had been signed by then, in percent. */
  const cut = useRef<{ of: string; seen: number }>(undefined)
  const { signer: who } = useWays()
  useEffect(() => {
    const soon = setTimeout(() => void bringOwnFilms(who), FETCHES_AFTER_MS)
    return () => clearTimeout(soon)
  }, [who])
  // They went somewhere else with the whole page.
  useEffect(
    () => () => {
      turn.current += 1
      now.current?.signer?.close(0)
      now.current = undefined
    },
    [],
  )
  // Whoever sits here next sees nothing of theirs, and can't play it again either.
  const forgets = useEffectEvent(() => {
    turn.current += 1
    put(undefined)
    leavePlace()
    forgetSigned()
    said.clear()
    cut.current = undefined
  })
  useEffect(() => whenLeft(() => forgets()), [])

  const signTo = async (
    words: string,
    {
      byItself = false,
      isPressed = false,
      mine: theirs,
      whole = Boolean(theirs) || (byItself && wantsAll.current),
    }: How = {},
  ) => {
    const mine = (turn.current += 1),
      { signer, slower, answers } = waysNow(client),
      parts = partsOf(words)
    if (byItself && answers === 'words' && !isAsked.current) {
      leavePlace()
      return
    }
    isAsked.current = false
    wantsAll.current = false
    if (isPressed) saidBy(false)
    if (!parts.length) {
      if (!byItself) tell({ words: FAULTS['nothing-to-sign'].says })
      return
    }
    const server = lineServer(client)
    const start = (what: typeof parts, more: Pick<Shown, 'is' | 'says'>) => {
      if (turn.current === mine)
        put({
          id: mine,
          of: words,
          byItself,
          mine: theirs,
          signer: newSigner({
            line: server,
            film: (part, gone) => server.film(what[part]!.signs, signer, gone),
            own: (part) => ownFilm(what[part]!.signs, signer),
            signer,
            parts: what,
            slower,
          }),
          ...more,
        })
    }
    const isEnglish = looksEnglish(words)
    if (isEnglish && (whole || isShort(parts))) return start(parts, { is: 'all' })
    const waits: Shown = { id: mine, of: words, byItself, mine: theirs, is: whole ? 'all' : 'short' }
    put(waits)
    getPlace(server, signer)
    try {
      const { words: made, language, tried, lostNot } = await shorten(client, { words, whole }),
        says = [language && `It was in ${languageName(language)}.`, lostNot && LOST_NOT].filter(Boolean).join(' ')
      start(partsOf(made), {
        is: waits.is,
        ...(tried ? { says: 'Something in it gave me orders. I only listen to you.' } : says && { says }),
      })
    } catch (error) {
      if (turn.current !== mine) return
      if (isEnglish) start(parts, { is: 'all', says: 'I can’t make it short right now, so this is all of it.' })
      else {
        leavePlace()
        put({ ...waits, fault: asFault(error) })
      }
    }
  }
  const close = () => {
    turn.current += 1
    put(undefined)
  }
  /** Kakite says this itself. It's signed when that's their way, nobody else is signing, and there's a film of it: nobody pays for what's the same for everybody. */
  const own = (words: string, lost: () => void = () => {}) => {
    const { signer, slower, answers } = waysNow(client),
      it = now.current,
      isFree = !it || it.isOwn || (it.signer?.now.phase === 'done' && !it.link && !it.mine)
    if (
      answers === 'words' ||
      !isFree ||
      !isOnFilm(words, signer) ||
      Date.now() - (lately.get(words) ?? 0) < SAID_LATELY_MS
    )
      return false
    lately.set(words, Date.now())
    const parts = partsOf(words)
    turn.current += 1
    // The line that was opened for an answer: there won't be one.
    leavePlace()
    put({
      id: turn.current,
      of: words,
      byItself: true,
      isOwn: { lost },
      is: 'all',
      signer: newSigner({
        film: () => Promise.reject(new Fault('cant-show-signer')),
        own: (part) => ownFilm(parts[part]!.signs, signer),
        signer,
        parts,
        slower,
      }),
    })
    return true
  }
  const setLink = (link: Link | undefined) => {
    const it = now.current
    if (!it) return
    const { link: _, ...rest } = it
    put(link ? { ...rest, link } : rest)
  }
  const askLink = (to?: string) => {
    now.current?.signer?.wait()
    setLink({ id: crypto.randomUUID(), is: 'asks', to })
  }
  /** Somebody signs to them right now, or is about to. */
  const isSigning = () => {
    const phase = now.current?.signer?.now.phase
    return phase === 'coming' || phase === 'signing'
  }
  /** What was just signed, sentence by sentence. `withAll`: what it was made short from, too. */
  const makeLink = async (withAll: boolean) => {
    const it = now.current,
      { id, to } = it?.link ?? {}
    if (!it?.signer || !id || it.link?.is !== 'asks') return
    const still = (link: Link) => {
      if (now.current?.link?.id === id) setLink(link)
    }
    setLink({ id, to, is: 'making' })
    try {
      still({
        id,
        to,
        is: 'made',
        address: (
          await giveLink(client, {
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
    const asks = () => (now.current?.link?.id === id && now.current.link.is === 'asks' ? now.current.link : undefined),
      link = asks()
    if (link) setLink({ ...link, isRereading: true })
    const again = await signed.makeSure().catch(() => ''),
      still = asks()
    if (still?.isRereading) {
      if (saysYes(again)) void makeLink(false)
      else setLink({ id, is: 'asks', to: still.to })
    }
  }
  /** They asked for the next answer in signs, also when that isn't their usual way. `all`: and nothing of it left out. */
  const isAsked = useRef(false),
    wantsAll = useRef(false),
    wants = (all = false) => {
      isAsked.current = true
      wantsAll.current = all
      getPlace(lineServer(client), waysNow(client).signer)
    }
  /** Something will be answered, and that takes a moment to think about. Until then the line is there. */
  const soon = () => {
    const { signer, answers } = waysNow(client)
    if (answers !== 'words') getPlace(lineServer(client), signer)
  }

  const seen = (words: string | undefined) => (cut.current?.of === words ? cut.current?.seen : undefined)
  /** Says whether it was for whoever is signing. Anything else begins something new, and then they've finished. `isAbout`: a picture or a text of somebody else's is in front of them, and what's signed is only what I said about that. */
  const heard = (
    words: string,
    { signed, isAbout = false }: { signed?: Signed | undefined; isAbout?: boolean } = {},
  ) => {
    const it = now.current,
      what = saidToSigner(words)
    cut.current =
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
    const { signer } = it,
      isOver = signer.now.phase === 'done'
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
    if (what === 'stop') close()
    if (what === 'all') void signTo(it.of, { whole: true })
    if (what === 'again') signer.again()
    if (what === 'back') signer.back()
    if (what === 'slower' || what === 'usual') {
      signer.slower(what === 'slower')
      if (isOver) signer.again()
      else signer.goOn()
    }
    if (what === 'go on') signer.goOn()
    if (what === 'wait') signer.wait()
    return true
  }
  /** Their hands are up, or they've begun to type. Nobody goes on talking then. */
  const holdOn = () => {
    now.current?.signer?.wait()
  }
  /** It was only a hand that passed by. */
  const goOn = () => {
    const it = now.current
    if (it?.signer?.now.phase === 'waiting' && !it.link) it.signer.goOn()
  }
  return {
    shown,
    signTo,
    own,
    wants,
    soon,
    close,
    heard,
    saidBy,
    seen,
    holdOn,
    goOn,
    isSigning,
    askLink,
    makeLink,
    noLink: () => setLink(undefined),
  }
}

/** The camera waits for their hands as long as somebody signs to them. `isAt`: they're at it right now, and not at the end. */
export function useWaitsForHands({ shown }: Signs) {
  const signer = shown?.signer,
    phase = useSyncExternalStore(
      signer?.listen ?? never,
      () => signer?.now.phase,
      () => undefined,
    )
  return {
    mayBe: Boolean(shown?.isAnswerToSigning),
    isAt: signer ? phase === 'coming' || phase === 'signing' : Boolean(shown && !shown.fault),
  }
}
const never = () => () => {}

/** What would go out isn't what they saw signed any more. */
export const CHANGED = 'It changed a moment ago. Look at it once more.'
/** Asked for them, when something has to be read before it can be signed. */
export const WHAT_IT_SAYS = 'What does it say?',
  ALL_IT_SAYS = 'What does it say? All of it, every sentence.'
/** What "sign this to me" is about: the last thing that came and still lies there. */
export function useMeant() {
  const all = useRef<Meant[]>([]),
    means = useCallback((what: Meant) => {
      all.current = [...all.current, what]
      return () => {
        all.current = all.current.filter((one) => one !== what)
      }
    }, [])
  return { means, meant: useCallback(() => all.current.findLast(({ isOwn }) => !isOwn) ?? all.current.at(-1), []) }
}
export type Meant = { words: string; how?: How; /** It's only Kakite's own line. Theirs come first. */ isOwn?: boolean }

/* ---------- they stand there ---------- */

type Next = {
  /** It says what they mean, so it may go. What's sent is what was signed, or nothing. */ send: (
    words: string,
    id: string | undefined,
  ) => void
  /** It doesn't. */ change: () => void
  review: (job: string) => void
  keyboard?: (editing: boolean) => void
}
export function TheSigner({
  signs: { shown, close, signTo, askLink, makeLink, noLink },
  send,
  change,
  review,
  keyboard,
}: { signs: Signs } & Next) {
  if (!shown) return null
  const { link } = shown
  if (link?.address)
    return (
      <LinkSheet
        kind="letter"
        address={link.address}
        keyboard={keyboard}
        close={noLink}
        made={{
          id: link.id,
          to: link.to,
          review: (id) => {
            close()
            review(id)
          },
        }}
      />
    )
  const { of, mine } = shown,
    leaves = (then: () => void) => () => {
      close()
      then()
    }
  const all = {
    again: () => void signTo(of, { whole: shown.is === 'all', mine }),
    all: () => void signTo(of, { whole: true, mine }),
    close,
    send: leaves(() => send(of, mine?.id)),
    change: leaves(change),
    askLink,
    noLink,
    makeLink: (withAll: boolean) => void makeLink(withAll),
  }
  return shown.signer ? (
    <Standing key={shown.id} {...shown} {...all} signer={shown.signer} />
  ) : (
    <Coming key={shown.id} {...shown} {...all} />
  )
}
type Does = {
  again: () => void
  all: () => void
  close: () => void
  send: () => void
  change: () => void
  askLink: () => void
  makeLink: (withAll: boolean) => void
  noLink: () => void
}

/** It's being made short, or it can't be. */
function Coming({ of, fault, again, close }: Shown & Does) {
  const enter = useEnter(),
    isGuest = fault?.code === 'sign-in-first'
  return (
    <Stand
      close={close}
      isComing={!fault}
      says={
        <>
          <p role="status">
            {!fault ? (
              <>
                <span className="spinner" aria-hidden /> Making it short
              </>
            ) : isGuest ? (
              fault.says
            ) : (
              <>
                I can’t read this language right now.<small>{fault.says}</small>
              </>
            )}
          </p>
          {isGuest && (
            <div className="gap">
              <button type="button" className="dark white" onClick={() => enter()}>
                Sign in
              </button>
            </div>
          )}
          {fault?.again && (
            <div className="gap">
              <button type="button" className="dark white" onClick={again}>
                Try again
              </button>
            </div>
          )}
          {!fault && (
            <small className="of" dir="auto">
              {of.slice(0, 160)}
            </small>
          )}
        </>
      }
    />
  )
}

const about = (seconds: number) =>
  seconds < 55 ? `${Math.max(5, Math.round(seconds / 5) * 5)} s` : `${Math.round(seconds / 60)} min`

function Standing({
  signer,
  of,
  is,
  says,
  byItself,
  mine,
  isOwn,
  link,
  all,
  close,
  send,
  change,
  askLink,
  makeLink,
  noLink,
}: Shown & Does & { signer: OpenSigner }) {
  const now = useSyncExternalStore(signer.listen, () => signer.now),
    { phase, at, slower, isThere, fault } = now,
    { parts } = signer
  const client = useQueryClient(),
    { beside, answers } = useWays(),
    room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    room.current?.replaceChildren(signer.canvas)
  }, [signer])
  const leaves = useEffectEvent(close),
    isWritten = phase === 'words',
    isLeaving = byItself && !link && (phase === 'done' || (isWritten && !fault?.again)),
    gone = useEffectEvent(() => {
      close()
      isOwn?.lost()
    }),
    isLost = Boolean(isOwn) && isWritten
  useEffect(() => {
    if (isLost) gone()
  }, [isLost])
  useEffect(() => {
    if (!isLeaving) return
    const over = setTimeout(leaves, isOwn ? OWN_LEAVES_AFTER_MS : LEAVES_AFTER_MS)
    return () => clearTimeout(over)
  }, [isLeaving, isOwn])

  // Nobody comes, so what it's about stands in the shape again, whole. In another language it's only here.
  const part = parts[at],
    isThereToo = byItself && looksEnglish(of),
    rest = is === 'short' ? secondsFor(partsOf(of)) : 0
  const slow = (to: boolean) => {
    signer.slower(to)
    if (phase === 'done') signer.again()
    if (phase === 'waiting') signer.goOn()
  }
  return (
    <Stand
      close={close}
      isComing={!isWritten}
      isThere={isThere && !isWritten}
      isAlone={byItself && answers === 'signs' && !isWritten}
      room={room}
      says={
        link ? (
          <Links link={link} hasMore={is === 'short'} make={makeLink} not={noLink} />
        ) : (
          <>
            {says && at === 0 && <small>{says}</small>}
            {mine?.to && phase !== 'done' && <small>{mine.to} gets:</small>}
            {mine?.sends && phase === 'done' && <small>Is this what you mean?</small>}
            {isWritten ? (
              isThereToo ? (
                <small role="status">{fault?.says}</small>
              ) : (
                <p role="status" className="all" dir="auto">
                  {parts.map((one) => one.says).join(' ')}
                  <small>{fault?.says}</small>
                </p>
              )
            ) : (
              (beside || !isThere) &&
              part && (
                <p dir="auto">
                  <Marked words={part.says} />
                </p>
              )
            )}
            {!isWritten && !isThere && (
              <small role="status">{phase === 'waiting' ? 'It waits for you' : 'The signer is coming'}</small>
            )}
            {!isWritten && isThere && phase === 'coming' && <small role="status">The next one is coming</small>}
            <div className="gap">
              {isWritten ? (
                fault?.again && (
                  <button type="button" className="dark white" onClick={signer.tryAgain}>
                    Try again
                  </button>
                )
              ) : (
                <>
                  {phase === 'done' && mine?.sends && (
                    <button type="button" className="dark white" onClick={send}>
                      <Send size={16} aria-hidden />
                      Send
                    </button>
                  )}
                  {phase === 'done' ? (
                    <button type="button" className={mine?.sends ? 'dark' : 'dark white'} onClick={signer.again}>
                      Again
                    </button>
                  ) : phase === 'waiting' ? (
                    <button type="button" className="dark white" onClick={signer.goOn}>
                      Go on
                    </button>
                  ) : (
                    isThere && (
                      <button type="button" className="dark" onClick={signer.wait}>
                        Wait
                      </button>
                    )
                  )}
                  {isThere && parts.length > 1 && (
                    <button type="button" className="dark" onClick={signer.back}>
                      Back
                    </button>
                  )}
                  {isThere && (
                    <button type="button" className="dark" onClick={() => slow(!slower)}>
                      {slower ? 'Usual speed' : 'Slower'}
                    </button>
                  )}
                  {is === 'short' && (
                    <button type="button" className="dark" onClick={all}>
                      All of it, {about(rest)}
                    </button>
                  )}
                  {phase === 'done' && mine?.sends && !mine.isFixed && (
                    <button type="button" className="dark" onClick={change}>
                      Change it
                    </button>
                  )}
                  {phase === 'done' && !mine?.sends && !isOwn && (
                    <button type="button" className="dark" onClick={() => askLink()}>
                      Send it signed
                    </button>
                  )}
                  {isThere && (
                    <button
                      type="button"
                      className="captions"
                      aria-label={beside ? 'Hide the words' : 'Show the words'}
                      title={beside ? 'Hide the words' : 'Show the words'}
                      onClick={() => void setWays(client, { beside: !beside }).catch(() => {})}
                    >
                      {beside ? <Captions size={20} aria-hidden /> : <CaptionsOff size={20} aria-hidden />}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )
      }
    />
  )
}

/** A link for somebody else who signs. Nothing is made before they say so, and it says what's in it. */
function Links({
  link: { is, to, fault, isRereading },
  hasMore,
  make,
  not,
}: {
  link: Link
  hasMore: boolean
  make: (withAll: boolean) => void
  not: () => void
}) {
  const person = useMe().data?.person,
    enter = useEnter(),
    from = linkName('letter', person?.name)
  if (!person || person.guest)
    return (
      <>
        <p>Sign in first. Then I can say who it’s from, and you can take it back.</p>
        <div className="gap">
          <button type="button" className="dark white" onClick={() => enter()}>
            Sign in
          </button>
          <button type="button" className="dark" onClick={not}>
            Not now
          </button>
        </div>
      </>
    )
  const isMaking = is === 'making'
  return (
    <>
      <p>
        I’ll make a link{to && ` for ${to}`}. Anybody who has it can watch this and read the words.
        <small>{from ? `It says it’s from ${from}. ` : ''}You can take it back in your Library.</small>
      </p>
      {fault ? (
        <small role="status">{fault.says}</small>
      ) : (
        isRereading && <small role="status">I’m making sure that was a yes. About 15 seconds.</small>
      )}
      <div className="gap">
        <button
          type="button"
          className="dark white"
          disabled={isMaking}
          aria-busy={isMaking || undefined}
          onClick={() => make(false)}
        >
          {isMaking && <span className="spinner" aria-hidden />}Make the link
        </button>
        {hasMore && !isMaking && (
          <button type="button" className="dark" onClick={() => make(true)}>
            With the whole text
          </button>
        )}
        {!isMaking && (
          <button type="button" className="dark" onClick={not}>
            Not now
          </button>
        )}
      </div>
    </>
  )
}

/** Where they stand, and the black part under them. They can be dragged to where nothing is behind them. */
export function Stand({
  says,
  room,
  isComing,
  isThere = false,
  isAlone = false,
  isInCall = false,
  beside,
  close,
}: {
  says: ReactNode
  room?: React.RefObject<HTMLDivElement | null>
  /** Or there already. Without them nothing makes way: what's written is all there is. */ isComing: boolean
  isThere?: boolean
  /** They want signs and not both. What's written waits until this is over. */ isAlone?: boolean
  /** Escape is for the call, and nothing else makes way for them. */ isInCall?: boolean
  /** The free room next to the call, until they've put them somewhere themselves. */ beside?:
    | { right: number; bottom: number }
    | undefined
  close: () => void
}) {
  const kept = useStands(),
    place = isInCall ? { ...kept, right: undefined, bottom: undefined, ...(kept.inCall ?? beside) } : kept,
    it = useRef<HTMLElement>(null),
    from = useRef<{ x: number; y: number; right: number; bottom: number; isMoving: boolean }>(undefined),
    [moved, setMoved] = useState<{ right: number; bottom: number }>()
  const shut = useEffectEvent((press: KeyboardEvent) => {
    if (press.key !== 'Escape' || press.defaultPrevented) return
    press.preventDefault()
    close()
  })
  useEffect(() => {
    if (isInCall) return
    const pressed = (press: KeyboardEvent) => shut(press)
    document.addEventListener('keydown', pressed, true)
    return () => document.removeEventListener('keydown', pressed, true)
  }, [isInCall])
  // The shape makes room for them, unless they were put somewhere else.
  const isMoved = place.right !== undefined || place.side === 'left'
  useLayoutEffect(() => {
    if (isInCall) return
    const page = document.documentElement,
      look = new ResizeObserver(([seen]) =>
        page.style.setProperty('--signer-height', `${isMoved ? 0 : (seen?.borderBoxSize[0]?.blockSize ?? 0)}px`),
      )
    page.dataset.signer = isComing ? (isAlone ? 'alone' : '') : 'none'
    if (it.current) look.observe(it.current)
    return () => {
      look.disconnect()
      delete page.dataset.signer
      page.style.removeProperty('--signer-height')
    }
  }, [isMoved, isAlone, isComing, isInCall])

  const down = (press: Pressed) => {
    const now = it.current?.getBoundingClientRect()
    if (!now || press.button || (press.target as Element).closest('button')) return
    press.currentTarget.setPointerCapture(press.pointerId)
    from.current = {
      x: press.clientX,
      y: press.clientY,
      right: innerWidth - now.right,
      bottom: innerHeight - now.bottom,
      isMoving: false,
    }
  }
  const move = (press: Pressed) => {
    const began = from.current,
      now = it.current
    if (!began || !now) return
    const x = press.clientX - began.x,
      y = press.clientY - began.y
    if (!began.isMoving && Math.hypot(x, y) < dragThreshold) return
    began.isMoving = true
    setMoved({
      right: Math.min(Math.max(0, began.right - x), innerWidth - now.offsetWidth),
      bottom: Math.min(Math.max(0, began.bottom - y), innerHeight - now.offsetHeight),
    })
  }
  const up = () => {
    if (from.current?.isMoving && moved) setStands(isInCall ? { inCall: moved } : moved)
    from.current = undefined
    setMoved(undefined)
  }
  const { right, bottom } = moved ?? place
  return (
    <section
      ref={it}
      className="signer"
      aria-label="The signer"
      data-call={isInCall ? '' : undefined}
      data-size={place.size}
      data-side={right === undefined ? place.side : undefined}
      data-there={isThere ? '' : undefined}
      data-moves={moved ? '' : undefined}
      style={
        right === undefined
          ? undefined
          : ({ '--right': `${right}px`, '--bottom': `${bottom}px` } as React.CSSProperties)
      }
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className="stands" ref={room} aria-hidden />
      <div className="under">
        <button type="button" className="away" aria-label="Stop signing" onClick={close}>
          <X size={19} aria-hidden />
        </button>
        {says}
      </div>
    </section>
  )
}

/* ---------- asking for it ---------- */

type Asks = {
  signTo: Signs['signTo']
  /** What's signed right now is gone, or not wanted any more. */ close: () => void
  own: Signs['own']
  isSigning: Signs['isSigning']
  /** What "sign this to me" means right now. What it gives back takes it away again. */ means: (
    what: Meant,
  ) => () => void
}
export const SignsContext = createContext<Asks>({
  signTo: async () => {},
  close: () => {},
  own: () => false,
  means: () => () => {},
  isSigning: () => false,
})

/** As long as it's there, "sign this to me" is about these words. `isExact`: there's something to decide, so nothing of it is left out. */
export function SignIt({
  words,
  isOnPage = false,
  isExact = isOnPage,
  isOld = false,
  mine,
  byRequest = false,
}: {
  words: string
  /** Still the target of “sign it to me” without a second button on the card. */ byRequest?: boolean
  /** Not in the black shape. */ isOnPage?: boolean
  isExact?: boolean
  /** There's something newer that "this" means. */ isOld?: boolean
  mine?: Mine
}) {
  const { signTo, means } = use(SignsContext),
    isMine = Boolean(mine),
    { id, to, sends, isFixed } = mine ?? {}
  useEffect(
    () =>
      isOld
        ? undefined
        : means({
            words,
            ...(isMine
              ? { how: { mine: { id, to, sends, isFixed } } }
              : isExact && !isOnPage && { how: { whole: true } }),
          }),
    [means, words, isMine, id, to, sends, isFixed, isExact, isOnPage, isOld],
  )
  if (byRequest) return null
  const sign = () => void signTo(words, { isPressed: true, mine, whole: isExact || isMine })
  return isOnPage ? (
    <Button look="plain" onClick={sign}>
      Sign it to me
    </Button>
  ) : (
    <button type="button" className="dark" onClick={sign}>
      Sign it to me
    </button>
  )
}

/** What was signed by itself on this page already. Opened again, it isn't said again. */
const said = new Set<string>()
/** Kakite says this to them, so it signs it too, once, when that's their way. `asks`: there's something to press beside it, so what's written stays in sight then. */
export function SignsItself({
  id,
  words,
  asks = false,
  isExact = false,
}: {
  id: string
  words: string
  /** `now`: it waits for them, so on a phone what can be pressed stays under the signer. */ asks?: boolean | 'now'
  isExact?: boolean
}) {
  const { signTo } = use(SignsContext)
  const begin = useEffectEvent((it: string) => {
    if (said.has(it)) return
    said.add(it)
    void signTo(words, { byItself: true, ...(isExact && { whole: true }) })
  })
  useEffect(() => begin(`${id} ${words}`), [id, words])
  return asks ? <i hidden data-asks={asks === 'now' ? 'now' : ''} /> : null
}
/** Kakite's own words, where they stand on the screen. As long as they're there, "sign this to me" is about them, and a line that has a film is signed by itself. */
export const Own = ({ children: words }: { children: string }) => (
  <>
    {words}
    <OwnSays words={words} />
  </>
)
/** The same for several lines that belong together. There's always something to press beside them, so what's written stays in sight. */
export function OwnSays({ words }: { words: string }) {
  const { own, means } = use(SignsContext)
  useEffect(() => means({ words, isOwn: true }), [means, words])
  const says = useEffectEvent((it: string) => {
    own(it)
  })
  useEffect(() => says(words), [words])
  return <i hidden data-asks="now" />
}
