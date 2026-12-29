import { whatChanged } from '@kakite/core/changed'
import { baseOf, languageName } from '@kakite/core/languages'
import { shortly } from '@kakite/ui/frame/kept'
import { useKeepUpToDate } from '@kakite/ui/live'
import { useKeepPhone } from '@kakite/ui/phone'
import { Signing } from '@kakite/ui/frame/signing'
import { Copy } from '@kakite/ui/parts/copy'
import { hasFirst } from '@kakite/ui/making'
import { typeHere } from '@kakite/ui/focus'
import { Check, Eye, Hand, LockKeyhole, Pencil, X } from 'lucide-react'
import { Fragment, useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import type { Asks, Selected } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { Lid } from './lid.tsx'
import type { Answer, Line, Now } from './now.ts'
import { useOver } from './use-over.ts'

/** Long enough to read, and to reach for a button. */
const READ_IT_MS = 2_600, PRESS_IT_MS = 9_000, A_LETTER_MS = 70
/** Then they've walked away. The words are in the Library. */
const WAITS_MS = 60_000

export function Over() {
  const { now, top, setTop, turn, about, notAbout, onGlass, drawRound, clearGlass, away, next, putWaiting, take, back, mineBack, answerInstead, show, here, type } = useOver()
  const usual = onGlass === 'pen' ? 'Draw round it' : undefined
  const drawn = onGlass === 'drawing' ? clearGlass : undefined
  // Under an answer about it, it's clear already.
  const last = now.is === 'signing' || now.is === 'typing' ? now.under : undefined, isClear = last?.is === 'answer' && last.of === about?.words
  const what = onGlass === 'round' ? <About drop={clearGlass}>About what you drew round</About> : about && !isClear && <AboutWords {...about} drop={notAbout} />
  useKeepUpToDate()
  return (
    <Lid top={top} setTop={setTop} isAway={now.is === 'away'}>
      {now.is === 'signing' && (
        <>
          {now.under && <Under {...now.under} wipe={drawn} />}
          <div className="signs">
            <Phone />
            <Signing key={turn} stays={now.stays} says={usual ?? (now.under?.is === 'answer' ? 'Ask me more' : now.stays ? 'What’s next?' : undefined)} began={() => void here()} got={(words) => void take(words)} close={() => { const { under } = now; if (under) show(under); else away() }} type={() => type(now.under)} />
            {!onGlass && <button type="button" className="over round" aria-label="Draw round something" onClick={drawRound}><Pencil size={20} aria-hidden /></button>}
          </div>
          {what}
        </>
      )}
      {now.is === 'answer' && <><Answered {...now} wipe={drawn} away={away} leaves={() => away(true)} /><div className="to-type"><button type="button" onClick={() => type(now)}>Ask me more</button></div></>}
      {now.is === 'changes' && <Changes old={now.made.old ?? ''} words={now.made.note.words} keep={next} undo={() => mineBack(now.made, now.asked)} answer={now.about && (() => answerInstead(now.made, now.asked, now.about!))} before={hasFirst(now.made.note) ? () => void back(now.made.note) : undefined} />}
      {now.is === 'writing' && <p className="strip" role="status"><span className="spinner" aria-hidden /><span className="line lit">{now.words}</span>{now.looksAt && <span className="looks"><Eye size={18} aria-hidden />Looking at {now.looksAt}</span>}</p>}
      {now.is === 'line' && <OneLine key={now.says} {...now} />}
      {now.is === 'waits' && <Waits words={now.words} why={now.why} put={now.why === 'tooLong' ? undefined : putWaiting} away={() => away()} />}
      {now.is === 'letMe' && <LetMe {...now.asks} isToSee={Boolean(now.goOn)} away={() => away()} />}
      {now.is === 'typing' && (
        <>
          {now.under && <Under {...now.under} wipe={drawn} />}
          <Type says={now.under?.is === 'answer' ? 'Ask me more' : undefined} take={(words) => void take(words, { typed: true })} />
          {what}
        </>
      )}
    </Lid>
  )
}

/** The way to a phone that's this computer's camera is only open while it's needed. */
function Phone() { useKeepPhone(); return null }

/** Something passes by itself, but never from under your mouse. */
function usePasses(ms: number, then: () => void) {
  const [held, setHeld] = useState(false), pass = useEffectEvent(then)
  useEffect(() => { if (held) return; const timer = setTimeout(pass, ms); return () => clearTimeout(timer) }, [held, ms])
  return { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false) }
}

/** The last thing, over the camera or the line to type in. It doesn't go by itself then: that would take what's under it along. */
const Under = (it: (Answer | Line) & { wipe: (() => void) | undefined }) => (it.is === 'answer' ? <Answered {...it} /> : <OneLine {...it} isStill />)

/** More letters than this, buttons too, and the buttons go under the words. */
const IN_A_ROW = 52
const MARKS = { done: Check, lock: LockKeyhole }

function OneLine({ says, mark, acts = [], next, stays, isStill }: Line & { isStill?: boolean }) {
  const hold = usePasses(Math.max(stays ? PRESS_IT_MS : READ_IT_MS, says.length * A_LETTER_MS), isStill ? () => {} : next), Mark = mark && MARKS[mark], isTall = [says, ...acts.map((act) => act.says)].join('').length > IN_A_ROW
  return (
    <p className={isTall ? 'strip tall' : 'strip'} role="status" {...hold}>
      {Mark && <Mark className={mark} size={20} aria-hidden />}
      <span className="line">{says}</span>
      {acts.map(({ says: name, does, aside }, i) => <button key={i} type="button" className={i || aside ? 'dark' : 'dark white'} onClick={does}>{name}</button>)}
      {stays && !isStill && <button type="button" className="shuts" aria-label="Close" onClick={next}><X size={19} aria-hidden /></button>}
    </p>
  )
}

type Why = Extract<Now, { is: 'waits' }>['why']
const WHERE_TO: Record<Why, string> = { nowhere: 'Click a box, and it goes in.', elsewhere: 'You’re somewhere else now.', changed: 'Select the old words, and I put these there.', readOnly: 'Those can only be read. Here’s mine.', tooLong: 'That’s too much for one go. This is the first part.', link: 'The link in it would go.', orders: 'Something there gave me orders. Is this what you meant?' }

function Waits({ words, why, put, away }: { words: string; why: Why; put: (() => void) | undefined; away: () => void }) {
  const hold = usePasses(WAITS_MS, away)
  return (
    <div className="card" role="status" {...hold}>
      <p className="fine">{WHERE_TO[why]}</p>
      <p className="mine" dir="auto">{words}</p>
      <div className="gap">
        {put && <button type="button" className="dark white" onClick={put}>{why === 'link' ? 'Change it anyway' : 'Put it here'}</button>}
        <Copy className={put ? 'dark' : 'dark white'} words={words} />
        <button type="button" className="shuts" aria-label="Close" onClick={away}><X size={19} aria-hidden /></button>
      </div>
    </div>
  )
}

/** So they can see what "this" is. */
const AboutWords = ({ words, isCut, drop }: Selected & { drop: () => void }) => <About drop={drop}>{isCut ? 'About the first part of' : 'About'} “{shortly(words)}”</About>
function About({ children, drop }: { children: ReactNode; drop: () => void }) {
  return (
    <p className="about">
      <span className="line" dir="auto">{children}</span>
      <button type="button" className="shuts" aria-label="It isn’t about this" onClick={drop}><X size={17} aria-hidden /></button>
    </p>
  )
}

/** What they asked about something. It stays while they read it, and they can go on asking. */
function Answered({ asked, made, acts = [], wipe, away, leaves }: Answer & { /** There's something of mine on their screen. */ wipe: (() => void) | undefined; away?: () => void; leaves?: () => void }) {
  const { words = '', language, english, tried, is } = made.written ?? {}, hold = usePasses(WAITS_MS, leaves ?? (() => {}))
  return (
    <div className="card" role="status" {...hold}>
      <p className="fine">{asked}</p>
      <p className="answer" dir="auto">{words}</p>
      {english && language && <p className="fine">In {languageName(baseOf(language))}. In English: {english}</p>}
      {tried && <p className="fine"><LockKeyhole size={17} aria-hidden /> Something there gave me orders. I only listen to you.</p>}
      <div className="gap">
        {is !== 'which' && <Copy className="dark" words={words} />}
        {acts.map(({ says, does }, i) => <button key={i} type="button" className={is === 'which' ? 'dark white' : 'dark'} onClick={does}>{says}</button>)}
        {wipe && is !== 'which' && <button type="button" className="dark" onClick={wipe}>Take it away</button>}
        {away && <button type="button" className="shuts" aria-label="Close" onClick={away}><X size={19} aria-hidden /></button>}
      </div>
    </div>
  )
}

const CROSSED = { same: 'span', gone: 's', new: 'ins' } as const
function Changes({ old, words, keep, undo, answer, before }: { old: string; words: string; keep: () => void; undo: () => void; /** It was about something they selected, so they may only have asked. */ answer: (() => void) | undefined; /** It was changed more than once, so theirs isn't the crossed-out one. */ before?: (() => void) | undefined }) {
  const hold = usePasses(WAITS_MS, keep)
  return (
    <div className="card" role="status" {...hold}>
      <p className="changes" dir="auto">{whatChanged(old, words).map(({ words: part, is }, i) => { const Part = CROSSED[is], end = part.trimEnd(); return <Fragment key={i}><Part>{end}</Part>{part.slice(end.length)}</Fragment> })}</p>
      <div className="gap">
        <button type="button" className="dark white" onClick={keep}>Keep it</button>
        {before && <button type="button" className="dark" onClick={before}>The one before</button>}
        <button type="button" className="dark" onClick={undo}>Put mine back</button>
        {answer && <button type="button" className="dark" onClick={answer}>Answer instead</button>}
      </div>
    </div>
  )
}

/** Over the Mac's own list. It goes on by itself when Kakite is switched on there. */
function LetMe({ list, how, isToSee, away }: Asks & { isToSee: boolean; away: () => void }) {
  return (
    <div className="card help">
      <h2>{how === 'drag' ? 'Drag me into the list' : isToSee ? 'Let me see what’s in front of you' : 'Let me put your words in the box'}</h2>
      {how === 'drag'
        ? <><button type="button" className="me" draggable aria-label={`Kakite. Drag it into “${list}”`} onDragStart={(drag) => { drag.preventDefault(); mac.drag() }}><Hand size={34} strokeWidth={2} aria-hidden /></button><p className="fine">Already there? Switch me on.</p></>
        : <ol>{['Press +', 'Pick Kakite', 'Choose At Any Time'].map((step) => <li key={step}>{step}</li>)}</ol>}
      <div className="gap"><button type="button" className="dark" onClick={away}>Later</button></div>
    </div>
  )
}

function Type({ says = 'Type to Kakite', take }: { says?: string | undefined; take: (words: string) => void }) {
  const [words, setWords] = useState('')
  return (
    <form className="to-type" onSubmit={(sent) => { sent.preventDefault(); if (words.trim()) take(words.trim()) }}>
      <input aria-label={says} placeholder={says} autoComplete="off" value={words} ref={typeHere} onChange={(typed) => setWords(typed.target.value)} />
    </form>
  )
}
