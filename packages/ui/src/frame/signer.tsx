// Somebody signs to you: they stand on the page, cut out, with the words under them. What it's about can be anything with words in it.
import { FAULTS, Fault, asFault } from '@kakite/core/faults'
import { saysYes } from '@kakite/core/jobs'
import { getPlace, leavePlace } from '@kakite/core/signing/place'
import { looksEnglish } from '@kakite/core/signing/shorter'
import { newSigner, type OpenSigner } from '@kakite/core/signing/signer'
import { isShort, partsOf, saidToSigner, secondsFor } from '@kakite/core/signing/to-sign'
import { languageName } from '@kakite/core/languages'
import { useQueryClient } from '@tanstack/react-query'
import { Captions, CaptionsOff, X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as Pressed, type ReactNode } from 'react'
import { giveOut, hasShare } from '../data/give-out.ts'
import { setWays, useMe, useWays, waysNow } from '../data/me.ts'
import { giveLink } from '../data/links.ts'
import { lineServer } from '../data/signing.ts'
import { setStands, shorten, useStands } from '../data/signs.ts'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { Marked } from '../parts/marked.tsx'
import { useEnter } from './enter.tsx'
import { useNote } from './note.tsx'

/** Nobody asked for it, so it doesn't stay for longer than they need to say "again". */
const LEAVES_AFTER_MS = 8_000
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
  link?: Link
}
/** For somebody else who signs. It's named once, so trying again never makes a second one. */
type Link = { id: string; is: 'asks' | 'making' | 'made'; address?: string; fault?: Fault }
type How = { /** Nobody asked: Kakite answers in signs, because that's their way. */ byItself?: boolean; /** All of it, and not the short version. */ whole?: boolean }
export type Signs = ReturnType<typeof useSigns>

export function useSigns() {
  const client = useQueryClient(), tell = useNote(), [shown, setShown] = useState<Shown>(), now = useRef<Shown>(undefined), turn = useRef(0)
  const put = (next: Shown | undefined) => { if (now.current?.signer !== next?.signer) now.current?.signer?.close(); now.current = next; setShown(next) }
  // They went somewhere else with the whole page.
  useEffect(() => () => { turn.current += 1; now.current?.signer?.close(0); now.current = undefined }, [])

  const signTo = async (words: string, { byItself = false, whole = false }: How = {}) => {
    const mine = (turn.current += 1), { signer, slower, answers } = waysNow(client), parts = partsOf(words)
    if (byItself && answers === 'words' && !isAsked.current) { leavePlace(); return }
    isAsked.current = false
    if (!parts.length) { if (!byItself) tell({ words: FAULTS['nothing-to-sign'].says }); return }
    const server = lineServer(client)
    const start = (what: typeof parts, more: Pick<Shown, 'is' | 'says'>) => { if (turn.current === mine) put({ id: mine, of: words, byItself, signer: newSigner({ line: server, film: (part, gone) => server.film(what[part]!.signs, signer, gone), signer, parts: what, slower }), ...more }) }
    const isEnglish = looksEnglish(words)
    if (isEnglish && (whole || isShort(parts))) return start(parts, { is: 'all' })
    const waits: Shown = { id: mine, of: words, byItself, is: whole ? 'all' : 'short' }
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
  const setLink = (link: Link | undefined) => { const it = now.current; if (!it) return; const { link: _, ...rest } = it; put(link ? { ...rest, link } : rest) }
  const askLink = () => { now.current?.signer?.wait(); setLink({ id: crypto.randomUUID(), is: 'asks' }) }
  /** What was just signed, sentence by sentence. `withAll`: what it was made short from, too. */
  const makeLink = async (withAll: boolean) => {
    const it = now.current, { id } = it?.link ?? {}
    if (!it?.signer || !id || it.link?.is !== 'asks') return
    const still = (link: Link) => { if (now.current?.link?.id === id) setLink(link) }
    setLink({ id, is: 'making' })
    try { still({ id, is: 'made', address: (await giveLink(client, { id, words: it.signer.parts.map(({ says }) => says).join('\n'), ...(withAll && { of: it.of }) })).address }) }
    catch (error) { still({ id, is: 'asks', fault: asFault(error) }) }
  }
  /** They asked for the next answer in signs, also when that isn't their usual way. */
  const isAsked = useRef(false), wants = () => { isAsked.current = true; getPlace(lineServer(client), waysNow(client).signer) }
  /** Something will be answered, and that takes a moment to think about. Until then the line is there. */
  const soon = () => { const { signer, answers } = waysNow(client); if (answers !== 'words') getPlace(lineServer(client), signer) }

  /** Says whether it was for whoever is signing. Anything else begins something new, and then they've finished. */
  const heard = (words: string) => {
    const it = now.current, what = saidToSigner(words)
    if (!it) return false
    if (it.link?.is === 'asks' && saysYes(words)) { void makeLink(false); return true }
    if (it.link && what === 'stop') { setLink(undefined); return true }
    if (!what || !it.signer) { close(); return what === 'stop' }
    const { signer } = it, isOver = signer.now.phase === 'done'
    if (what === 'link') { askLink(); return true }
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
  return { shown, signTo, wants, soon, close, heard, holdOn, askLink, makeLink, noLink: () => setLink(undefined) }
}

/** Asked for them, when something has to be read before it can be signed. */
export const WHAT_IT_SAYS = 'What does it say?'
/** What "sign this to me" is about: the last thing that came and still lies there. */
export function useMeant() {
  const all = useRef<string[]>([]), means = useCallback((what: string) => { all.current = [...all.current, what]; return () => { const its = all.current.lastIndexOf(what); if (its >= 0) all.current = all.current.toSpliced(its, 1) } }, [])
  return { means, meant: useCallback(() => all.current.at(-1), []) }
}

/* ---------- they stand there ---------- */

export function TheSigner({ signs: { shown, close, signTo, askLink, makeLink, noLink } }: { signs: Signs }) {
  if (!shown) return null
  const all = { again: () => void signTo(shown.of, { whole: shown.is === 'all' }), all: () => void signTo(shown.of, { whole: true }), close, askLink, noLink, makeLink: (withAll: boolean) => void makeLink(withAll) }
  return shown.signer ? <Standing key={shown.id} {...shown} {...all} signer={shown.signer} /> : <Coming key={shown.id} {...shown} {...all} />
}
type Does = { again: () => void; all: () => void; close: () => void; askLink: () => void; makeLink: (withAll: boolean) => void; noLink: () => void }

/** It's being made short, or it can't be. */
function Coming({ of, fault, again, close }: Shown & Does) {
  return (
    <Stand close={close} says={
      <>
        <p role="status">{fault ? 'I can’t read this language right now.' : <><span className="spinner" aria-hidden /> Making it short</>}{fault && <small>{fault.says}</small>}</p>
        {fault?.again && <div className="gap"><button type="button" className="dark white" onClick={again}>Try again</button></div>}
        {!fault && <small className="of" dir="auto">{of.slice(0, 160)}</small>}
      </>
    } />
  )
}

const about = (seconds: number) => (seconds < 55 ? `${Math.max(5, Math.round(seconds / 5) * 5)} s` : `${Math.round(seconds / 60)} min`)

function Standing({ signer, of, is, says, byItself, link, all, close, askLink, makeLink, noLink }: Shown & Does & { signer: OpenSigner }) {
  const now = useSyncExternalStore(signer.listen, () => signer.now), { phase, at, slower, isThere, fault } = now, { parts } = signer
  const client = useQueryClient(), { beside, answers } = useWays(), room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { room.current?.replaceChildren(signer.canvas) }, [signer])
  const leaves = useEffectEvent(close), isLeaving = byItself && phase === 'done' && !link
  useEffect(() => { if (!isLeaving) return; const over = setTimeout(leaves, LEAVES_AFTER_MS); return () => clearTimeout(over) }, [isLeaving])

  const part = parts[at], isWritten = phase === 'words', rest = is === 'short' ? secondsFor(partsOf(of)) : 0
  const slow = (to: boolean) => { signer.slower(to); if (phase === 'done') signer.again(); if (phase === 'waiting') signer.goOn() }
  return (
    <Stand close={close} isThere={isThere && !isWritten} isAlone={byItself && answers === 'signs' && !isWritten} room={room} says={link ? <Links link={link} hasMore={is === 'short'} make={makeLink} not={noLink} /> :
      <>
        {says && at === 0 && <small>{says}</small>}
        {isWritten ? <p role="status" className="all" dir="auto">{parts.map((one) => one.says).join(' ')}<small>{fault?.says}</small></p>
          : (beside || !isThere) && part && <p dir="auto"><Marked words={part.says} /></p>}
        {!isWritten && !isThere && <small role="status">The signer is coming</small>}
        {!isWritten && isThere && phase === 'coming' && <small role="status">The next one is coming</small>}
        <div className="gap">
          {isWritten ? fault?.again && <button type="button" className="dark white" onClick={signer.tryAgain}>Try again</button> : (
            <>
              {phase === 'done' ? <button type="button" className="dark white" onClick={signer.again}>Again</button> : isThere && (phase === 'waiting' ? <button type="button" className="dark white" onClick={signer.goOn}>Go on</button> : <button type="button" className="dark" onClick={signer.wait}>Wait</button>)}
              {isThere && parts.length > 1 && <button type="button" className="dark" onClick={signer.back}>Back</button>}
              {isThere && <button type="button" className="dark" onClick={() => slow(!slower)}>{slower ? 'Usual speed' : 'Slower'}</button>}
              {is === 'short' && <button type="button" className="dark" onClick={all}>All of it, {about(rest)}</button>}
              {phase === 'done' && <button type="button" className="dark" onClick={askLink}>Send it signed</button>}
              {isThere && <button type="button" className="captions" aria-label={beside ? 'Hide the words' : 'Show the words'} title={beside ? 'Hide the words' : 'Show the words'} onClick={() => void setWays(client, { beside: !beside }).catch(() => {})}>{beside ? <Captions size={20} aria-hidden /> : <CaptionsOff size={20} aria-hidden />}</button>}
            </>
          )}
        </div>
      </>
    } />
  )
}

/** A link for somebody else who signs. Nothing is made before they say so, and it says what's in it. */
function Links({ link: { is, address, fault }, hasMore, make, not }: { link: Link; hasMore: boolean; make: (withAll: boolean) => void; not: () => void }) {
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
        {hasShare() && <button type="button" className="dark white" onClick={() => void giveOut(address).then((it) => setOpened(it !== 'given' && it !== 'closed'))}>Send it</button>}
        <Copy className={hasShare() ? 'dark' : 'dark white'} words={address} />
        <button type="button" className="dark" onClick={not}>Done</button>
      </div>
    </>
  )
  const isMaking = is === 'making'
  return (
    <>
      <p>I’ll make a link. Anybody who has it can watch this and read the words.<small>{person.name.trim() ? `It says it’s from ${person.name.trim()}. ` : ''}You can take it back in your Library.</small></p>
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

type Asks = { signTo: Signs['signTo']; /** What "sign this to me" means right now. What it gives back takes it away again. */ means: (words: string) => () => void }
export const SignsContext = createContext<Asks>({ signTo: async () => {}, means: () => () => {} })

/** As long as it's there, "sign this to me" is about these words. */
export function SignIt({ words, isOnPage = false }: { words: string; /** Not in the black shape. */ isOnPage?: boolean }) {
  const { signTo, means } = use(SignsContext)
  useEffect(() => means(words), [means, words])
  const sign = () => void signTo(words, { whole: isOnPage })
  return isOnPage ? <Button look="plain" onClick={sign}>Sign it to me</Button> : <button type="button" className="dark" onClick={sign}>Sign it to me</button>
}

/** What was signed by itself on this page already. Opened again, it isn't said again. */
const said = new Set<string>()
/** Kakite says this to them, so it signs it too, once, when that's their way. */
export function SignsItself({ id, words }: { id: string; words: string }) {
  const { signTo } = use(SignsContext)
  const begin = useEffectEvent((it: string) => { if (said.has(it)) return; said.add(it); void signTo(words, { byItself: true }) })
  useEffect(() => begin(`${id} ${words}`), [id, words])
  return null
}
