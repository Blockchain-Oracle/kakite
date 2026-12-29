// Something that other people will see. It shows exactly what goes out, to whom and from where, waits for a yes, and then says where it stands until the end.
import { asFault, type FaultCode } from '@kakite/core/faults'
import { CHECKING_AFTER_MS, couldBeSend, filledIn, gapSays, gapsIn, isGoing, isOld, isOver, isWaiting, leftOut, LEAVES_AFTER_MS, saidToCard, type ToCards } from '@kakite/core/cards'
import { Check, ChevronLeft, ExternalLink, Pencil, Send, Trash2, Zap } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { useIsElsewhere } from '../data/jobs.ts'
import { useToCards, type MyCard } from '../data/things.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { Face } from '../parts/face.tsx'
import { typeHere } from '../parts/focus.ts'
import { More } from '../parts/more.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { useNote } from './note.tsx'
import { useHint, useInFront, useSaysHow, useShape } from './shape-context.ts'
import { Go } from './where.tsx'

/** It changed under their finger. For so long nothing is sent, so they press what they've read. */
const RESTS_MS = 1_200
/** What a card does when nothing else is said. Only this one has a sign the box can show. */
const SENDS = 'Send'
const TICKS_MS = 200, LOOKS_AGAIN_MS = 60_000

export const names = ({ to }: Pick<MyCard, 'to'>) => to.map(({ name }) => name).join(to.length > 2 ? ', ' : ' and ')
/** "To Maya", or what it is when it isn't for anybody: "Dinner at Oma's". */
export const titleOf = (card: Pick<MyCard, 'to' | 'about' | 'app'>) => (card.to.length ? `To ${names(card)}` : (card.about ?? card.app ?? 'A message'))
const secondsLeft = ({ until = 0 }: MyCard, now: number) => Math.max(1, Math.ceil((until - now) / 1_000))

/** Where it stands, in one line. The same words in a list and on the card. */
export function standsLine(card: MyCard, now = Date.now()) {
  const there = card.here && standsThere(card)
  if (there) return there
  const { stands, app = 'The app', why } = card, to = card.to.length ? ` to ${names(card)}` : '', at = `${dayOf(card.stoodAt) === 'Today' ? '' : `${dayOf(card.stoodAt)} `}at ${timeOf(card.stoodAt)}`
  const isSent = isSend(card)
  if (stands === 'counting') return `${isSent ? 'Sending' : 'Doing it'} in ${secondsLeft(card, now)}`
  if (stands === 'sending') return now - (card.since ?? now) > CHECKING_AFTER_MS ? `Checking if it ${isSent ? 'went' : 'worked'}` : isSent ? 'Sending' : 'Doing it'
  if (stands === 'sent') return `${isSent ? `Sent${to}` : 'Done'} ${at}`
  if (stands === 'not-sent') return `Not ${isSent ? 'sent' : 'done'}. ${why ?? `${app} didn’t take it.`}`
  if (stands === 'unsure') return `I’m not sure it ${isSent ? 'went' : 'worked'}`
  if (stands === 'left') return `Nobody knows if it ${isSent ? 'went' : 'worked'}`
  return `Not ${isSent ? 'sent' : 'done'} yet`
}
/** In an app without a connection nobody gives us a receipt. So it says what was seen in that window, and never "sent". */
function standsThere({ stands, to, app = 'that app', does, stoodAt, why }: MyCard) {
  if (stands === 'sent') return does !== SENDS ? `Pressed in ${app} at ${timeOf(stoodAt)}` : to.length ? `It’s in the chat with ${names({ to })}` : `It’s in ${app}`
  if (stands === 'sending') return `Pressing it in ${app}`
  return stands === 'unsure' ? why ?? undefined : undefined
}

/** A letter is sent. An event is made, and a task is given away. */
const isSend = ({ does }: Pick<MyCard, 'does'>) => does === SENDS

/** They said something to it that can't be done now. This is why. */
function whyNot(cards: MyCard[]) {
  const has = (stands: MyCard['stands']) => cards.some((card) => card.stands === stands)
  if (has('sending')) return 'It’s on its way already.'
  // Beginning to say something takes it back, and they were quicker than our server.
  if (has('counting')) return 'I stopped it while you said that. Say it once more.'
  if (has('unsure')) return 'Look first if it’s there. I won’t send it twice.'
  return cards.length > 1 ? 'That’s all of them.' : `${standsLine(cards[0]!)}.`
}
const isCutOff = (code: FaultCode) => code === 'cant-reach-us' || code === 'no-internet'
const CHANGED = 'It changed a moment ago. Look at it once more.'
/** An answer to what's open is short. Anything longer is something they want done with it. */
const A_SHORT_ANSWER = 8, LEAVE = /^(?:please )?(?:leave|take) (?:it|that|this|that part|this part) out(?: please)?[.!]?$/i
/** What's still open stands out, as a question. */
const Words = ({ words, gaps }: { words: string; gaps: string[] }) => (gaps.length ? words.split(/(\[[^[\]\n]+\])/).map((part, i) => (gaps.includes(part) ? <mark key={i}>{part.slice(1, -1)}</mark> : part)) : words)

/** Moves on by itself, and quickly while something counts. */
function useNow(isMoving: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), isMoving ? TICKS_MS : LOOKS_AGAIN_MS)
    return () => clearInterval(timer)
  }, [isMoving])
  return now
}

/** Everything that can be done with one or more cards. What goes wrong is said at the bottom, and the card shows how it is now. */
function useDoes(cards: MyCard[]) {
  const toCards = useToCards(), tell = useNote(), { keep } = useShape()
  const [busy, setBusy] = useState(false), [isFromBefore, setIsFromBefore] = useState(false)
  /** A yes that hasn't reached our server yet, and whether they've begun to say something since. */
  const isOnItsWay = useRef(false), held = useRef(false)
  const act = async (asked: ToCards) => {
    setBusy(true)
    try { return await toCards(asked) } catch (error) {
      const { code, says } = asFault(error)
      // This device's clock is wrong, and our server's isn't. So it's asked here too.
      if (code === 'card-old') setIsFromBefore(true)
      // The answer got lost, and perhaps only the answer. Nobody knows then what our server did.
      tell({ words: isCutOff(code) ? 'I can’t reach Kakite right now, so I don’t know if that worked.' : says })
      return undefined
    } finally { setBusy(false) }
  }
  /** `old`: the screen says that it's from another day, so they've seen that. */
  const yes = async (which: MyCard[], old: boolean) => {
    held.current = false
    isOnItsWay.current = true
    const now = await act({ do: 'yes', cards: which.map(({ id, print }) => ({ id, print })), old }), counts = idsThat(now ?? [])
    isOnItsWay.current = false
    if (held.current && counts.length) await back(counts)
  }
  const back = async (ids = idsThat(cards)) => {
    const now = await act({ do: 'back', ids }), [late] = now?.filter(({ stands }) => stands !== 'waiting') ?? []
    if (late) tell({ words: 'Too late, it’s gone', ...(late.to.length && { act: { says: 'Write “ignore that”', does: () => void keep(`Write to ${names(late)}: sorry, please ignore my last message.`) } }) })
  }
  /** They've begun to sign or type. */
  const hold = () => { if (idsThat(cards).length) void back(); else if (isOnItsWay.current) held.current = true }
  const drop = async (card: MyCard) => { if (await act({ do: 'drop', id: card.id })) tell({ words: card.here && !card.fixed ? `Not sent. The words are still in the box in ${card.app}` : 'Thrown away', undo: () => void act({ do: 'undrop', id: card.id }) }) }
  return { busy, isFromBefore, act, yes, back, hold, drop }
}
const idsThat = (cards: Pick<MyCard, 'id' | 'stands'>[], stands: MyCard['stands'] = 'counting') => cards.filter((card) => card.stands === stands).map(({ id }) => id)

/** Escape takes it back, for as long as it counts. */
function useEscape(isOn: boolean, back: () => void) {
  const pressed = useEffectEvent((press: KeyboardEvent) => { if (press.key !== 'Escape' || press.defaultPrevented) return; press.preventDefault(); back() })
  useEffect(() => {
    if (!isOn) return
    const hear = (press: KeyboardEvent) => pressed(press)
    document.addEventListener('keydown', hear, { capture: true })
    return () => document.removeEventListener('keydown', hear, { capture: true })
  }, [isOn])
}

/* ---------- one ---------- */

export function CardOpen({ card, from }: { card: MyCard; from: 'home' | 'library' }) {
  const { id, print, words, about, app, account, link, stands, more, fixed } = card
  const does = useDoes([card]), { busy } = does, now = useNow(isGoing(card)), tell = useNote(), { sign } = useShape()
  const [changing, setChanging] = useState<string>()
  const isElsewhere = useIsElsewhere(card.here?.device)
  /** What they've seen, and whether other words came from another device since. */
  const [saw, setSaw] = useState({ print, words, isOther: false }), [rests, setRests] = useState(false)
  const [mine, setMine] = useState<string>()
  if (saw.print !== print) { const isOther = words !== mine; setSaw({ print, words, isOther }); setRests(isOther) }
  useEffect(() => { if (!rests) return; const timer = setTimeout(() => setRests(false), RESTS_MS); return () => clearTimeout(timer) }, [rests])

  const waits = isWaiting(card), isAsked = waits && changing === undefined, gaps = waits ? gapsIn(card) : [], [gap] = isAsked ? gaps : [], without = gap && leftOut(words, gap), old = isOld(card, now) || does.isFromBefore, yes = () => { if (!rests && !busy && !gap) void does.yes([card], old) }
  const change = (to: string) => does.act({ do: 'change', id, print, words: to })
  /** Only what they typed themselves needs no second look. It stays there until it's really saved. */
  const keep = async () => { const to = changing?.trim(); if (to && to !== words) { setMine(to); if (!(await change(to))) return } setChanging(undefined) }
  /** What was open is filled in, or left out. It's theirs, so it needs no second look. */
  const put = async (to: string, says: string) => {
    setMine(to)
    const [now_] = (await change(to)) ?? []
    if (now_) tell({ words: says, undo: () => { setMine(words); void does.act({ do: 'change', id, print: now_.print, words }) } })
  }
  const fill = (said: string) => { if (gap && said.trim()) void put(filledIn(words, gap, said), 'It’s in') }, leave = () => { if (without) void put(without, 'Left out') }
  useEscape(stands === 'counting', () => void does.back())
  useSaysHow(isAsked && !gap && card.does === SENDS)
  useHint(gap && gapSays(gap))
  useInFront({
    said(what) {
      if (what === 'hold') { does.hold(); return undefined }
      if (what === 'back' && stands === 'counting') { void does.back(); return '' }
      if (!waits) return whyNot([card])
      if (what === 'back') return 'Nothing’s going out.'
      if (!isAsked) return 'Keep your change first.'
      if (what === 'send' && gap) return `${gapSays(gap)} Tell me that first, or leave it out.`
      if (what === 'send' && rests) return CHANGED
      if (what === 'send') yes(); else void does.drop(card)
      return ''
    },
    ...(gap && { heard: (said: string) => { if (saidToCard(said) || couldBeSend(said) || said.trim().split(/\s+/).length > A_SHORT_ANSWER) return undefined; if (LEAVE.test(said.trim()) && without) leave(); else fill(said); return '' } }),
    ...(isOver(card) && { over: true }), ...(stands === 'counting' && { counts: true }),
    ...(isAsked && { seen: print }), ...(isAsked && !fixed && { card: { words, change: async (to) => { if (!(await change(to))) throw new Error('not changed') } } }),
  })

  return (
    <>
      <header className="head"><Go className="back" to={[from]}><ChevronLeft size={20} aria-hidden />{from === 'home' ? 'Home' : 'Library'}</Go></header>
      <article className="letter" data-lit={isAsked ? '' : undefined}>
        <Head card={card} />
        {about && card.to.length > 0 && <h2 className="about-line">{about}</h2>}
        {changing === undefined
          ? <p className="exact" dir="auto"><Words words={words} gaps={gaps} /></p>
          : <textarea className="exact" aria-label="Change it" value={changing} ref={typeHere} onChange={(typed) => setChanging(typed.target.value)} onKeyDown={(press) => { if (press.key === 'Escape') { press.preventDefault(); setChanging(undefined) } if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) void keep() }} />}
        {more && <More more={more} />}
        {saw.isOther && waits && <p className="soft">{changing === undefined ? 'This changed a moment ago. It’s the new one.' : 'It changed somewhere else meanwhile. Your words are still here.'}</p>}
        {isAsked && isElsewhere && <p className="soft">This one is waiting on your computer. It’s pressed there, so be at it.</p>}
        {isAsked && old && <p className="soft">You wrote this {onDay(card.changedAt)}. Still {isSend(card) ? 'send' : 'do'} it?</p>}
        {stands === 'not-sent' && changing === undefined && <Says><b>{standsLine(card)}</b></Says>}
        {changing !== undefined && <div className="gap">{waits && <Button busy={busy} onClick={() => void keep()}>Keep this</Button>}<Button look="plain" onClick={() => setChanging(undefined)}>Cancel</Button></div>}
        {gap && (
          <Says more={<>
            <button type="button" className="dark white" disabled={busy} onClick={() => sign({ says: gapSays(gap), got: fill })}>Sign it</button>
            {without && <button type="button" className="dark" disabled={busy} onClick={leave}>Leave that part out</button>}
          </>}><b>{gapSays(gap)}</b> Nobody told me, so I left it open.{gaps.length > 1 && ` ${gaps.length === 2 ? 'One' : gaps.length - 1} more after that.`}</Says>
        )}
        {isAsked && (
          <div className="gap">
            <Button busy={busy} disabled={rests || Boolean(gap)} onClick={yes}>{isSend(card) ? <Send size={19} aria-hidden /> : <Check size={19} aria-hidden />}{stands === 'not-sent' ? `${card.does} again` : card.does}</Button>
            {!fixed && <Button look="plain" onClick={() => setChanging(words)}><Pencil size={19} aria-hidden />Change it</Button>}
            <Button look="round" aria-label="Throw it away" onClick={() => void does.drop(card)}><Trash2 size={20} aria-hidden /></Button>
          </div>
        )}
        {stands === 'counting' && <Counting cards={[card]} now={now} back={() => void does.back()} />}
        {stands === 'sending' && <Says mark={<span className="spinner" aria-hidden />}><b>{standsLine(card, now)}</b></Says>}
        {stands === 'unsure' && (
          <Says more={<>
            {isWeb(link) && <a className="dark white" href={link} target="_blank" rel="noreferrer">Look in {app}</a>}
            <button type="button" className="dark" disabled={busy} onClick={() => void does.act({ do: 'looked', id, found: 'there' })}>It’s there</button>
            <button type="button" className="dark" disabled={busy} onClick={() => void does.act({ do: 'looked', id, found: 'not there' })}>It isn’t</button>
            <button type="button" className="dark" disabled={busy} onClick={() => void does.act({ do: 'looked', id, found: 'whatever' })}>Leave it</button>
          </>}><b>{standsLine(card)}.</b> {card.here ? `I pressed it once, and won’t do it twice. Look in ${app} if it’s still in the box.` : `${app ?? 'The app'} hasn’t answered. I won’t do it twice. Look there first${account ? `, as ${account}` : ''}.`}</Says>
        )}
        {isOver(card) && (
          <Says mark={stands === 'sent' && <Check size={21} aria-hidden />} more={stands === 'sent' && isWeb(link) && <a className="dark" href={link} target="_blank" rel="noreferrer"><ExternalLink size={17} aria-hidden />Open it</a>}><b>{standsLine(card)}</b></Says>
        )}
      </article>
    </>
  )
}

const Head = ({ card }: { card: MyCard }) => <div className="who"><CardMark card={card} /><span><ForWhom card={card} /></span></div>
/** Who it's for and where it goes out from, the same wherever a yes can be given. An address that didn't come from them says so. */
function ForWhom({ card }: { card: MyCard }) {
  const { to, app, account } = card, from = [app, account && `from ${account}`].filter(Boolean).join(', '), found = to.filter((one) => one.found)
  return (
    <>
      <b>{titleOf(card)}</b>
      {to.some(({ address }) => address) && <small>{to.map(({ address, name }) => address ?? name).join(', ')}</small>}
      {from && <small>{from}</small>}
      {found.length > 0 && <small className="found">{found.length === to.length ? 'This address' : names({ to: found })} came from something I read, not from you.</small>}
    </>
  )
}
export const CardMark = ({ card }: { card: MyCard }) => (card.to[0] ? <Face name={card.to[0].name} /> : card.logo ? <AppMark app={card.logo} name={card.app ?? ''} /> : <span className="mark">{isSend(card) ? <Send size={20} aria-hidden /> : <Zap size={20} aria-hidden />}</span>)

/** Kakite itself speaks in black, under the words that are theirs. */
const Says = ({ mark, more, children }: { mark?: ReactNode; more?: ReactNode; children: ReactNode }) => (
  <div className="says-so" role="status">{mark}<p>{children}</p>{more && <div className="gap">{more}</div>}</div>
)

function Counting({ cards, now, back }: { cards: MyCard[]; now: number; back: () => void }) {
  const [first] = cards, left = secondsLeft(first!, now), [gone] = useState(() => LEAVES_AFTER_MS - Math.max(0, (first!.until ?? now) - now))
  return (
    <div className="says-so one-row">
      <span className="counts" aria-hidden><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19.5" /><circle cx="22" cy="22" r="19.5" pathLength="1" style={{ animationDuration: `${LEAVES_AFTER_MS}ms`, animationDelay: `${-gone}ms` }} /></svg>{left}</span>
      <p role="status"><b>{!cards.every(isSend) ? (cards.length > 1 ? `Doing all ${cards.length}` : 'Doing it') : cards.length > 1 ? `Sending ${cards.length}` : `Sending to ${first!.to.length ? names(first!) : (first!.app ?? 'them')}`}</b></p>
      <button type="button" className="dark white" onClick={back}>Take it back</button>
    </div>
  )
}

/* ---------- several things of one job, with one yes ---------- */

export function CardsOpen({ cards }: { cards: MyCard[] }) {
  const does = useDoes(cards), counting = cards.filter(({ stands }) => stands === 'counting'), now = useNow(cards.some(isGoing))
  const [off, setOff] = useState<string[]>([]), waits = cards.filter(isWaiting), picked = waits.filter((card) => !off.includes(card.id) && !gapsIn(card).length)
  /** Exactly these, as they were read. When one changes under their finger, it has to be looked at again. */
  const prints = waits.map(({ print }) => print).join(), [saw, setSaw] = useState(prints), [rests, setRests] = useState(false)
  if (saw !== prints) { setSaw(prints); setRests(true) }
  useEffect(() => { if (!rests) return; const timer = setTimeout(() => setRests(false), RESTS_MS); return () => clearTimeout(timer) }, [rests])
  const yes = () => { if (picked.length && !rests && !does.busy) void does.yes(picked, does.isFromBefore || picked.some((card) => isOld(card, now))) }
  const isGoingOut = cards.some(isGoing), isAsked = waits.length > 0 && !counting.length, doesWhat = picked[0]?.does ?? waits[0]?.does ?? SENDS
  useEscape(counting.length > 0, () => void does.back())
  useSaysHow(isAsked && doesWhat === SENDS)
  useInFront({
    said(what) {
      if (what === 'hold') { does.hold(); return undefined }
      if (what === 'back' && counting.length) { void does.back(); return '' }
      if (!isAsked || (what === 'back' && isGoingOut)) return whyNot(cards)
      if (what === 'back') return 'Nothing’s going out.'
      if (what === 'drop') return 'Open the one you mean first.'
      if (rests) return CHANGED
      yes()
      return picked.length ? '' : 'You’ve ticked none of them.'
    },
    ...(cards.every(isOver) && { over: true }), ...(counting.length > 0 && { counts: true }),
    ...(isAsked && { seen: picked.map(({ print }) => print).join() }),
  })
  return (
    <>
      <header className="head"><Go className="back" to={['home']}><ChevronLeft size={20} aria-hidden />Home</Go></header>
      <article className="letter" data-lit={isAsked ? '' : undefined}>
        <h1>{isGoingOut ? 'On their way' : !waits.length ? 'That’s all of them' : waits.length < cards.length ? `${inWords(waits.length)} still wait${waits.length === 1 ? 's' : ''}` : `${inWords(waits.length)} things go out. All of them?`}</h1>
        <ul className="several">
          {cards.map((card) => {
            const { id } = card, waiting = isWaiting(card), gaps = waiting ? gapsIn(card) : [], isPicked = !off.includes(id) && !gaps.length
            return (
              <li key={id}>
                <label>
                  <CardMark card={card} />
                  <span><ForWhom card={card} />{card.about && card.to.length > 0 && <b className="about">{card.about}</b>}<span className="exact" dir="auto"><Words words={card.words} gaps={gaps} /></span>{card.more && <More more={card.more} />}{(!waiting || card.stands === 'not-sent') && <small>{standsLine(card, now)}</small>}{waiting && isOld(card, now) && <small>You wrote this {onDay(card.changedAt)}.</small>}</span>
                  {waiting && <input type="checkbox" checked={isPicked} disabled={gaps.length > 0} onChange={() => setOff(isPicked ? [...off, id] : off.filter((one) => one !== id))} />}
                </label>
                <Go className="link" to={['home', id, 'only']}>{gaps.length ? 'Fill it in first' : waiting ? 'Change it' : 'Open'}</Go>
              </li>
            )
          })}
        </ul>
        {counting.length > 0 && <Counting key={counting[0]!.until} cards={counting} now={now} back={() => void does.back()} />}
        {isAsked && <div className="gap"><Button busy={does.busy} disabled={rests || !picked.length} onClick={yes}>{doesWhat === SENDS ? <Send size={19} aria-hidden /> : <Check size={19} aria-hidden />}{doesWhat}{picked.length > 0 && ` ${picked.length}`}</Button><Go className="btn plain" to={['home']}>Not now</Go></div>}
      </article>
    </>
  )
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const inWords = (count: number) => WORDS[count] ?? String(count)
const onDay = (iso: string) => { const day = dayOf(iso); return day === 'Today' ? `at ${timeOf(iso)}` : day === 'Yesterday' ? 'yesterday' : `on ${day}` }
/** It came from an app. Only a real web address is ever opened. */
const isWeb = (link: string | undefined): link is string => link?.startsWith('https://') ?? false
