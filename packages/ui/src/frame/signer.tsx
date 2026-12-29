// Somebody signs to you: they stand on the page, cut out, with the words under them. What it's about can be anything with words in it.
import { FAULTS, Fault, asFault } from '@kakite/core/faults'
import { saysYes } from '@kakite/core/jobs'
import { getPlace, leavePlace } from '@kakite/core/signing/place'
import { looksEnglish } from '@kakite/core/signing/shorter'
import { newSigner, type OpenSigner } from '@kakite/core/signing/signer'
import { isShort, partsOf, saidToSigner, secondsFor, whoGetsIt } from '@kakite/core/signing/to-sign'
import { languageName } from '@kakite/core/languages'
import { useQueryClient } from '@tanstack/react-query'
import { Captions, CaptionsOff, Send, X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as Pressed, type ReactNode } from 'react'
import { giveOut, hasShare } from '../data/give-out.ts'
import { setWays, useMe, useWays, waysNow } from '../data/me.ts'
import { giveLink } from '../data/links.ts'
import { bringOwnFilms, isOnFilm, ownFilm } from '../data/own-films.ts'
import { lineServer } from '../data/signing.ts'
import { setStands, shorten, useStands } from '../data/signs.ts'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Marked } from '../parts/marked.tsx'
import { useEnter } from './enter.tsx'
import { useNote } from './note.tsx'

/** Nobody asked for it, so it doesn't stay for longer than they need to say "again". */
const LEAVES_AFTER_MS = 8_000
/** What it says still stands there, with what can be pressed. So they go sooner. */
const OWN_LEAVES_AFTER_MS = 2_500
/** The same thing going wrong again and again is signed once in a while, and always written. */
const SAID_LATELY_MS = 60_000
/** After everything they're waiting for. */
const FETCHES_AFTER_MS = 2_000
const lately = new Map<string, number>()
/** A hand that shakes isn't dragging. */
const MOVES_FROM = 5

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
}
/** Their own words, signed back to them before they go. */
export type Mine = { /** Who gets them. */ to?: string | undefined; /** "Send" is what they'd do with them next. */ sends?: boolean | undefined; /** Nothing about them can be changed any more. */ isFixed?: boolean | undefined }
/** For somebody else who signs. It's named once, so trying again never makes a second one. */
type Link = { id: string; is: 'asks' | 'making' | 'made'; /** They said who gets it. */ to?: string | undefined; address?: string; fault?: Fault }
type How = { /** Nobody asked: Kakite answers in signs, because that's their way. */ byItself?: boolean; /** All of it, and not the short version. */ whole?: boolean | undefined; /** Never made short: they want to know what exactly goes out. */ mine?: Mine | undefined }
export type Signs = ReturnType<typeof useSigns>

export function useSigns() {
  const client = useQueryClient(), tell = useNote(), [shown, setShown] = useState<Shown>(), now = useRef<Shown>(undefined), turn = useRef(0)
  const put = (next: Shown | undefined) => { if (now.current?.signer !== next?.signer) now.current?.signer?.close(); now.current = next; setShown(next) }
  const { signer: who } = useWays()
  useEffect(() => { const soon = setTimeout(() => void bringOwnFilms(who), FETCHES_AFTER_MS); return () => clearTimeout(soon) }, [who])
  // They went somewhere else with the whole page.
  useEffect(() => () => { turn.current += 1; now.current?.signer?.close(0); now.current = undefined }, [])

  const signTo = async (words: string, { byItself = false, mine: theirs, whole = Boolean(theirs) }: How = {}) => {
    const mine = (turn.current += 1), { signer, slower, answers } = waysNow(client), parts = partsOf(words)
    if (byItself && answers === 'words' && !isAsked.current) { leavePlace(); return }
    isAsked.current = false
    if (!parts.length) { if (!byItself) tell({ words: FAULTS['nothing-to-sign'].says }); return }
    const server = lineServer(client)
    const start = (what: typeof parts, more: Pick<Shown, 'is' | 'says'>) => { if (turn.current === mine) put({ id: mine, of: words, byItself, mine: theirs, signer: newSigner({ line: server, film: (part, gone) => server.film(what[part]!.signs, signer, gone), own: (part) => ownFilm(what[part]!.signs, signer), signer, parts: what, slower }), ...more }) }
    const isEnglish = looksEnglish(words)
    if (isEnglish && (whole || isShort(parts))) return start(parts, { is: 'all' })
    const waits: Shown = { id: mine, of: words, byItself, mine: theirs, is: whole ? 'all' : 'short' }
    put(waits)
    getPlace(server, signer)
    try {
      const { words: made, language, tried } = await shorten(client, { words, whole })
      start(partsOf(made), { is: waits.is, ...(tried ? { says: 'Something in it gave me orders. I only listen to you.' } : language ? { says: `It was in ${languageName(language)}.` } : {}) })
    } catch (error) {
      if (turn.current !== mine) return
      if (isEnglish) start(parts, { is: 'all', says: 'I can’t make it short right now, so this is all of it.' })
      else { leavePlace(); put({ ...waits, fault: asFault(error) }) }
    }
  }
  const close = () => { turn.current += 1; put(undefined) }
  /** Kakite says this itself. It's signed when that's their way, nobody else is signing, and there's a film of it: nobody pays for what's the same for everybody. */
  const own = (words: string, lost: () => void = () => {}) => {
    const { signer, slower, answers } = waysNow(client), it = now.current, isFree = !it || it.isOwn || (it.signer?.now.phase === 'done' && !it.link && !it.mine)
    if (answers === 'words' || !isFree || !isOnFilm(words, signer) || Date.now() - (lately.get(words) ?? 0) < SAID_LATELY_MS) return false
    lately.set(words, Date.now())
    const parts = partsOf(words)
    turn.current += 1
    // The line that was opened for an answer: there won't be one.
    leavePlace()
    put({ id: turn.current, of: words, byItself: true, isOwn: { lost }, is: 'all', signer: newSigner({ film: () => Promise.reject(new Fault('cant-show-signer')), own: (part) => ownFilm(parts[part]!.signs, signer), signer, parts, slower }) })
    return true
  }
  const setLink = (link: Link | undefined) => { const it = now.current; if (!it) return; const { link: _, ...rest } = it; put(link ? { ...rest, link } : rest) }
  const askLink = (to?: string) => { now.current?.signer?.wait(); setLink({ id: crypto.randomUUID(), is: 'asks', to }) }
  /** What was just signed, sentence by sentence. `withAll`: what it was made short from, too. */
  const makeLink = async (withAll: boolean) => {
    const it = now.current, { id, to } = it?.link ?? {}
    if (!it?.signer || !id || it.link?.is !== 'asks') return
    const still = (link: Link) => { if (now.current?.link?.id === id) setLink(link) }
    setLink({ id, to, is: 'making' })
    try { still({ id, to, is: 'made', address: (await giveLink(client, { id, words: it.signer.parts.map(({ says }) => says).join('\n'), ...(withAll && { of: it.of }) })).address }) }
    catch (error) { still({ id, to, is: 'asks', fault: asFault(error) }) }
  }
  /** They asked for the next answer in signs, also when that isn't their usual way. */
  const isAsked = useRef(false), wants = () => { isAsked.current = true; getPlace(lineServer(client), waysNow(client).signer) }
  /** Something will be answered, and that takes a moment to think about. Until then the line is there. */
  const soon = () => { const { signer, answers } = waysNow(client); if (answers !== 'words') getPlace(lineServer(client), signer) }

  /** What they stopped with what they've just said, and how much of it had been signed by then, in percent. */
  const cut = useRef<{ of: string; seen: number }>(undefined), seen = (words: string | undefined) => (cut.current?.of === words ? cut.current?.seen : undefined)
  /** Says whether it was for whoever is signing. Anything else begins something new, and then they've finished. */
  const heard = (words: string) => {
    const it = now.current, what = saidToSigner(words)
    cut.current = it?.signer && !it.isOwn && !['done', 'words'].includes(it.signer.now.phase) ? { of: it.of, seen: Math.round((100 * it.signer.now.at) / it.signer.parts.length) } : undefined
    if (!it) return false
    if (it.link?.is === 'asks' && saysYes(words)) { void makeLink(false); return true }
    if (it.link && what === 'stop') { setLink(undefined); return true }
    if (!what || !it.signer) { close(); return what === 'stop' }
    const { signer } = it, isOver = signer.now.phase === 'done'
    if (what === 'link') { askLink(whoGetsIt(words)); return true }
    if (it.link) setLink(undefined)
    if (what === 'stop') close()
    if (what === 'all') void signTo(it.of, { whole: true })
    if (what === 'again') signer.again()
    if (what === 'back') signer.back()
    if (what === 'slower' || what === 'usual') { signer.slower(what === 'slower'); if (isOver) signer.again(); else signer.goOn() }
    if (what === 'go on') signer.goOn()
    if (what === 'wait') signer.wait()
    return true
  }
  /** Their hands are up, or they've begun to type. Nobody goes on talking then. */
  const holdOn = () => { now.current?.signer?.wait() }
  return { shown, signTo, own, wants, soon, close, heard, seen, holdOn, askLink, makeLink, noLink: () => setLink(undefined) }
}

/** What would go out isn't what they saw signed any more. */
export const CHANGED = 'It changed a moment ago. Look at it once more.'
/** Asked for them, when something has to be read before it can be signed. */
export const WHAT_IT_SAYS = 'What does it say?'
/** What "sign this to me" is about: the last thing that came and still lies there. */
export function useMeant() {
  const all = useRef<Meant[]>([]), means = useCallback((what: Meant) => { all.current = [...all.current, what]; return () => { all.current = all.current.filter((one) => one !== what) } }, [])
  return { means, meant: useCallback(() => all.current.findLast(({ isOwn }) => !isOwn) ?? all.current.at(-1), []) }
}
export type Meant = { words: string; how?: How; /** It's only Kakite's own line. Theirs come first. */ isOwn?: boolean }

/* ---------- they stand there ---------- */

type Next = { /** It says what they mean, so it may go. What's sent is what was signed, or nothing. */ send: (words: string) => void; /** It doesn't. */ change: () => void; /** The link goes to whoever they named, the way anything goes that they ask for: with a yes before it. */ give: (words: string) => void }
export function TheSigner({ signs: { shown, close, signTo, askLink, makeLink, noLink }, send, change, give }: { signs: Signs } & Next) {
  if (!shown) return null
  const { of, mine } = shown, leaves = (then: () => void) => () => { close(); then() }
  const all = { again: () => void signTo(of, { whole: shown.is === 'all', mine }), all: () => void signTo(of, { whole: true, mine }), close, send: leaves(() => send(of)), change: leaves(change), give: (words: string) => leaves(() => give(words))(), askLink, noLink, makeLink: (withAll: boolean) => void makeLink(withAll) }
  return shown.signer ? <Standing key={shown.id} {...shown} {...all} signer={shown.signer} /> : <Coming key={shown.id} {...shown} {...all} />
}
type Does = { again: () => void; all: () => void; close: () => void; send: () => void; change: () => void; give: (words: string) => void; askLink: () => void; makeLink: (withAll: boolean) => void; noLink: () => void }

/** It's being made short, or it can't be. */
function Coming({ of, fault, again, close }: Shown & Does) {
  const enter = useEnter(), isGuest = fault?.code === 'sign-in-first'
  return (
    <Stand close={close} says={
      <>
        <p role="status">{!fault ? <><span className="spinner" aria-hidden /> Making it short</> : isGuest ? fault.says : <>I can’t read this language right now.<small>{fault.says}</small></>}</p>
        {isGuest && <div className="gap"><button type="button" className="dark white" onClick={() => enter()}>Sign in</button></div>}
        {fault?.again && <div className="gap"><button type="button" className="dark white" onClick={again}>Try again</button></div>}
        {!fault && <small className="of" dir="auto">{of.slice(0, 160)}</small>}
      </>
    } />
  )
}

const about = (seconds: number) => (seconds < 55 ? `${Math.max(5, Math.round(seconds / 5) * 5)} s` : `${Math.round(seconds / 60)} min`)

function Standing({ signer, of, is, says, byItself, mine, isOwn, link, all, close, send, change, give, askLink, makeLink, noLink }: Shown & Does & { signer: OpenSigner }) {
  const now = useSyncExternalStore(signer.listen, () => signer.now), { phase, at, slower, isThere, fault } = now, { parts } = signer
  const client = useQueryClient(), { beside, answers } = useWays(), room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { room.current?.replaceChildren(signer.canvas) }, [signer])
  const leaves = useEffectEvent(close), isLeaving = byItself && phase === 'done' && !link, gone = useEffectEvent(() => { close(); isOwn?.lost() }), isLost = Boolean(isOwn) && phase === 'words'
  useEffect(() => { if (isLost) gone() }, [isLost])
  useEffect(() => { if (!isLeaving) return; const over = setTimeout(leaves, isOwn ? OWN_LEAVES_AFTER_MS : LEAVES_AFTER_MS); return () => clearTimeout(over) }, [isLeaving, isOwn])

  const part = parts[at], isWritten = phase === 'words', rest = is === 'short' ? secondsFor(partsOf(of)) : 0
  const slow = (to: boolean) => { signer.slower(to); if (phase === 'done') signer.again(); if (phase === 'waiting') signer.goOn() }
  return (
    <Stand close={close} isThere={isThere && !isWritten} isAlone={byItself && answers === 'signs' && !isWritten} room={room} says={link ? <Links link={link} hasMore={is === 'short'} make={makeLink} give={give} not={noLink} /> :
      <>
        {says && at === 0 && <small>{says}</small>}
        {mine?.to && phase !== 'done' && <small>{mine.to} gets:</small>}
        {mine?.sends && phase === 'done' && <small>Is this what you mean?</small>}
        {isWritten ? <p role="status" className="all" dir="auto">{parts.map((one) => one.says).join(' ')}<small>{fault?.says}</small></p>
          : (beside || !isThere) && part && <p dir="auto"><Marked words={part.says} /></p>}
        {!isWritten && !isThere && <small role="status">The signer is coming</small>}
        {!isWritten && isThere && phase === 'coming' && <small role="status">The next one is coming</small>}
        <div className="gap">
          {isWritten ? fault?.again && <button type="button" className="dark white" onClick={signer.tryAgain}>Try again</button> : (
            <>
              {phase === 'done' && mine?.sends && <button type="button" className="dark white" onClick={send}><Send size={16} aria-hidden />Send</button>}
              {phase === 'done' ? <button type="button" className={mine?.sends ? 'dark' : 'dark white'} onClick={signer.again}>Again</button> : isThere && (phase === 'waiting' ? <button type="button" className="dark white" onClick={signer.goOn}>Go on</button> : <button type="button" className="dark" onClick={signer.wait}>Wait</button>)}
              {isThere && parts.length > 1 && <button type="button" className="dark" onClick={signer.back}>Back</button>}
              {isThere && <button type="button" className="dark" onClick={() => slow(!slower)}>{slower ? 'Usual speed' : 'Slower'}</button>}
              {is === 'short' && <button type="button" className="dark" onClick={all}>All of it, {about(rest)}</button>}
              {phase === 'done' && mine?.sends && !mine.isFixed && <button type="button" className="dark" onClick={change}>Change it</button>}
              {phase === 'done' && !mine?.sends && !isOwn && <button type="button" className="dark" onClick={() => askLink()}>Send it signed</button>}
              {isThere && <button type="button" className="captions" aria-label={beside ? 'Hide the words' : 'Show the words'} title={beside ? 'Hide the words' : 'Show the words'} onClick={() => void setWays(client, { beside: !beside }).catch(() => {})}>{beside ? <Captions size={20} aria-hidden /> : <CaptionsOff size={20} aria-hidden />}</button>}
            </>
          )}
        </div>
      </>
    } />
  )
}

/** A link for somebody else who signs. Nothing is made before they say so, and it says what's in it. */
function Links({ link: { is, to, address, fault }, hasMore, make, give, not }: { link: Link; hasMore: boolean; make: (withAll: boolean) => void; give: (words: string) => void; not: () => void }) {
  const person = useMe().data?.person, enter = useEnter(), [opened, setOpened] = useState(false)
  if (!person || person.guest) return (
    <>
      <p>Sign in first. Then I can say who it’s from, and you can take it back.</p>
      <div className="gap"><button type="button" className="dark white" onClick={() => enter()}>Sign in</button><button type="button" className="dark" onClick={not}>Not now</button></div>
    </>
  )
  if (address) return (
    <>
      <p role="status">Here’s your link.<small className="address">{address}</small></p>
      {opened && <small>Did it go? If not, the link is still here, and in your Library.</small>}
      <div className="gap">
        {to && <button type="button" className="dark white" onClick={() => give(`Send this link to ${to}: ${address}`)}>Send it to {to}</button>}
        {hasShare() && <button type="button" className={to ? 'dark' : 'dark white'} onClick={() => void giveOut(address).then((it) => setOpened(it !== 'given' && it !== 'closed'))}>{to ? 'Another way' : 'Send it'}</button>}
        <Copy className={to || hasShare() ? 'dark' : 'dark white'} words={address} />
        <button type="button" className="dark" onClick={not}>Done</button>
      </div>
    </>
  )
  const isMaking = is === 'making'
  return (
    <>
      <p>I’ll make a link{to && ` for ${to}`}. Anybody who has it can watch this and read the words.<small>{person.name.trim() ? `It says it’s from ${person.name.trim()}. ` : ''}You can take it back in your Library.</small></p>
      {fault && <small role="status">{fault.says}</small>}
      <div className="gap">
        <button type="button" className="dark white" disabled={isMaking} aria-busy={isMaking || undefined} onClick={() => make(false)}>{isMaking && <span className="spinner" aria-hidden />}Make the link</button>
        {hasMore && !isMaking && <button type="button" className="dark" onClick={() => make(true)}>With the whole text</button>}
        {!isMaking && <button type="button" className="dark" onClick={not}>Not now</button>}
      </div>
    </>
  )
}

/** Where they stand, and the black part under them. They can be dragged to where nothing is behind them. */
function Stand({ says, room, isThere = false, isAlone = false, close }: { says: ReactNode; room?: React.RefObject<HTMLDivElement | null>; isThere?: boolean; /** They want signs and not both. What's written waits until this is over. */ isAlone?: boolean; close: () => void }) {
  const place = useStands(), it = useRef<HTMLElement>(null), from = useRef<{ x: number; y: number; right: number; bottom: number; isMoving: boolean }>(undefined), [moved, setMoved] = useState<{ right: number; bottom: number }>()
  const shut = useEffectEvent((press: KeyboardEvent) => { if (press.key !== 'Escape' || press.defaultPrevented) return; press.preventDefault(); close() })
  useEffect(() => { const pressed = (press: KeyboardEvent) => shut(press); document.addEventListener('keydown', pressed, true); return () => document.removeEventListener('keydown', pressed, true) }, [])
  // The shape makes room for them, unless they were put somewhere else.
  const isMoved = place.right !== undefined || place.side === 'left'
  useLayoutEffect(() => {
    const page = document.documentElement, look = new ResizeObserver(([seen]) => page.style.setProperty('--signer-height', `${isMoved ? 0 : (seen?.borderBoxSize[0]?.blockSize ?? 0)}px`))
    page.dataset.signer = isAlone ? 'alone' : ''
    if (it.current) look.observe(it.current)
    return () => { look.disconnect(); delete page.dataset.signer; page.style.removeProperty('--signer-height') }
  }, [isMoved, isAlone])

  const down = (press: Pressed) => {
    const now = it.current?.getBoundingClientRect()
    if (!now || press.button || (press.target as Element).closest('button')) return
    press.currentTarget.setPointerCapture(press.pointerId)
    from.current = { x: press.clientX, y: press.clientY, right: innerWidth - now.right, bottom: innerHeight - now.bottom, isMoving: false }
  }
  const move = (press: Pressed) => {
    const began = from.current, now = it.current
    if (!began || !now) return
    const x = press.clientX - began.x, y = press.clientY - began.y
    if (!began.isMoving && Math.hypot(x, y) < MOVES_FROM) return
    began.isMoving = true
    setMoved({ right: Math.min(Math.max(0, began.right - x), innerWidth - now.offsetWidth), bottom: Math.min(Math.max(0, began.bottom - y), innerHeight - now.offsetHeight) })
  }
  const up = () => { if (from.current?.isMoving && moved) setStands(moved); from.current = undefined; setMoved(undefined) }
  const { right, bottom } = moved ?? place
  return (
    <section ref={it} className="signer" aria-label="The signer" data-size={place.size} data-side={right === undefined ? place.side : undefined} data-there={isThere ? '' : undefined} data-moves={moved ? '' : undefined} style={right === undefined ? undefined : { '--right': `${right}px`, '--bottom': `${bottom}px` } as React.CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="stands" ref={room} aria-hidden />
      <div className="under">
        <button type="button" className="away" aria-label="Stop signing" onClick={close}><X size={19} aria-hidden /></button>
        {says}
      </div>
    </section>
  )
}

/* ---------- asking for it ---------- */

type Asks = { signTo: Signs['signTo']; own: Signs['own']; /** What "sign this to me" means right now. What it gives back takes it away again. */ means: (what: Meant) => () => void }
export const SignsContext = createContext<Asks>({ signTo: async () => {}, own: () => false, means: () => () => {} })

/** As long as it's there, "sign this to me" is about these words. */
export function SignIt({ words, isOnPage = false, mine }: { words: string; /** Not in the black shape. */ isOnPage?: boolean; mine?: Mine }) {
  const { signTo, means } = use(SignsContext), isMine = Boolean(mine), { to, sends, isFixed } = mine ?? {}
  useEffect(() => means({ words, ...(isMine && { how: { mine: { to, sends, isFixed } } }) }), [means, words, isMine, to, sends, isFixed])
  const sign = () => void signTo(words, { mine, whole: isOnPage || isMine })
  return isOnPage ? <Button look="plain" onClick={sign}>Sign it to me</Button> : <button type="button" className="dark" onClick={sign}>Sign it to me</button>
}

/** What was signed by itself on this page already. Opened again, it isn't said again. */
const said = new Set<string>()
/** Kakite says this to them, so it signs it too, once, when that's their way. `asks`: there's something to press beside it, so what's written stays in sight then. */
export function SignsItself({ id, words, asks = false }: { id: string; words: string; asks?: boolean }) {
  const { signTo } = use(SignsContext)
  const begin = useEffectEvent((it: string) => { if (said.has(it)) return; said.add(it); void signTo(words, { byItself: true }) })
  useEffect(() => begin(`${id} ${words}`), [id, words])
  return asks ? <i hidden data-asks /> : null
}
/** Kakite's own words, where they stand on the screen. As long as they're there, "sign this to me" is about them, and a line that has a film is signed by itself. */
export function Own({ children: words }: { children: string }) {
  const { own, means } = use(SignsContext)
  useEffect(() => means({ words, isOwn: true }), [means, words])
  const says = useEffectEvent((it: string) => { own(it) })
  useEffect(() => says(words), [words])
  return words
}
