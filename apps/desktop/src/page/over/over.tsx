import { useKeepUpToDate } from '@kakite/ui/live'
import { useKeepPhone } from '@kakite/ui/phone'
import { Signing } from '@kakite/ui/frame/signing'
import { Copy } from '@kakite/ui/parts/copy'
import { typeHere } from '@kakite/ui/focus'
import { Check, Hand, LockKeyhole, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import type { Asks } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { Lid } from './lid.tsx'
import type { Line } from './now.ts'
import { useOver } from './use-over.ts'

/** Long enough to read, and to reach for a button. */
const READ_IT_MS = 2_600, PRESS_IT_MS = 9_000
/** Then they've walked away. The words are in the Library. */
const WAITS_MS = 60_000

export function Over() {
  const { now, top, setTop, turn, away, put, take, here, type } = useOver()
  useKeepUpToDate()
  return (
    <Lid top={top} setTop={setTop} isAway={now.is === 'away'}>
      {now.is === 'signing' && (
        <div className="signs">
          <Phone />
          <Signing key={turn} stays={now.stays} says={now.stays ? 'What’s next?' : undefined} began={() => void here()} got={(words) => void take(words)} close={away} type={type} />
        </div>
      )}
      {now.is === 'writing' && <p className="strip"><span className="spinner" aria-hidden /><span className="line lit">{now.words}</span></p>}
      {now.is === 'line' && <OneLine key={now.says} {...now} />}
      {now.is === 'waits' && <Waits words={now.words} isElsewhere={now.why === 'elsewhere'} put={() => void put(now.words, { here: true })} away={away} />}
      {now.is === 'letMe' && <LetMe {...now.asks} away={away} />}
      {now.is === 'typing' && <Type take={(words) => void take(words, { typed: true })} />}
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

const MARKS = { done: Check, lock: LockKeyhole }

function OneLine({ says, mark, acts = [], next, stays }: Line) {
  const hold = usePasses(stays ? PRESS_IT_MS : READ_IT_MS, next), Mark = mark && MARKS[mark]
  return (
    <p className="strip" role="status" {...hold}>
      {Mark && <Mark className={mark} size={20} aria-hidden />}
      <span className="line">{says}</span>
      {acts.map(({ says: name, does }, i) => <button key={i} type="button" className={i ? 'dark' : 'dark white'} onClick={does}>{name}</button>)}
      {stays && <button type="button" className="shuts" aria-label="Close" onClick={next}><X size={19} aria-hidden /></button>}
    </p>
  )
}

function Waits({ words, isElsewhere, put, away }: { words: string; isElsewhere: boolean; put: () => void; away: () => void }) {
  const hold = usePasses(WAITS_MS, away)
  return (
    <div className="card" role="status" {...hold}>
      <p className="fine">{isElsewhere ? 'You’re somewhere else now.' : 'Click a box, and it goes in.'}</p>
      <p className="mine">{words}</p>
      <div className="gap">
        <button type="button" className="dark white" onClick={put}>Put it here</button>
        <Copy className="dark" words={words} />
        <button type="button" className="shuts" aria-label="Close" onClick={away}><X size={19} aria-hidden /></button>
      </div>
    </div>
  )
}

/** Over the Mac's own list. It goes on by itself when Kakite is switched on there. */
function LetMe({ list, how, away }: Asks & { away: () => void }) {
  return (
    <div className="card help">
      <h2>{how === 'drag' ? 'Drag me into the list' : 'Let me put your words in the box'}</h2>
      {how === 'drag'
        ? <><button type="button" className="me" draggable aria-label={`Kakite. Drag it into “${list}”`} onDragStart={(drag) => { drag.preventDefault(); mac.drag() }}><Hand size={34} strokeWidth={2} aria-hidden /></button><p className="fine">Already there? Switch me on.</p></>
        : <ol>{['Press +', 'Pick Kakite', 'Choose At Any Time'].map((step) => <li key={step}>{step}</li>)}</ol>}
      <div className="gap"><button type="button" className="dark" onClick={away}>Later</button></div>
    </div>
  )
}

function Type({ take }: { take: (words: string) => void }) {
  const [words, setWords] = useState('')
  return (
    <form className="to-type" onSubmit={(sent) => { sent.preventDefault(); if (words.trim()) take(words.trim()) }}>
      <input aria-label="Type to Kakite" placeholder="Type to Kakite" autoComplete="off" value={words} ref={typeHere} onChange={(typed) => setWords(typed.target.value)} />
    </form>
  )
}
