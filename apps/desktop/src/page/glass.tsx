// The glass over the whole screen: a thin line round what Kakite is looking at, and what's drawn there. Their own line too, when they draw round something.
import '@kakite/ui/look.css'
import './glass.css'
import { wearSaved } from '@kakite/ui/engine/look'
import { Drawn } from '@kakite/ui/parts/drawn'
import { Held } from '@kakite/ui/parts/held'
import { Pad } from '@kakite/ui/parts/pad'
import { useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import type { Glass } from '../contract.ts'
import { mac } from './bridge.ts'

wearSaved()

/** What was drawn stays for as long as it takes to go. */
type Shown = Glass & { isGone: boolean; isHeld: boolean }
let now: Shown = { width: 0, height: 0, marks: [], isPen: false, isGone: true, isHeld: false }
const listeners = new Set<() => void>()
// Heard before anything is on the page: the first one comes the moment this window is there.
mac.hear('glass', (next) => {
  now = {
    ...next,
    isGone: !next.marks.length,
    marks: next.marks.length ? next.marks : now.marks,
    isHeld: Boolean(next.held),
    held: next.held ?? now.held,
  }
  listeners.forEach((heard) => heard())
})
const listen = (heard: () => void) => {
  listeners.add(heard)
  return () => {
    listeners.delete(heard)
  }
}

function TheGlass() {
  const { width, height, looksAt, marks, words, ink, isPen, isGone, held, isHeld } = useSyncExternalStore(
    listen,
    () => now,
  )
  // Their own line was there already, so nobody draws it once more.
  const [mine, setMine] = useState<string>(),
    isMine = marks.length === 1 && marks[0]!.path === mine
  return (
    <>
      {looksAt && (
        <div
          className="looks-at"
          style={{ left: looksAt[0], top: looksAt[1], width: looksAt[2], height: looksAt[3] }}
        />
      )}
      {held && (
        <div className="ink" data-gone={isHeld ? undefined : ''}>
          <Held key={held.how} {...held} />
        </div>
      )}
      {marks.length > 0 && !isPen && (
        <div className="ink" data-gone={isGone ? '' : undefined} data-still={isMine ? '' : undefined}>
          <Drawn
            key={JSON.stringify(marks)}
            marks={marks}
            {...(words && { words })}
            {...(ink && { ink: { busy: ink } })}
            width={width}
            height={height}
          />
        </div>
      )}
      {isPen && (
        <Pad
          width={width}
          height={height}
          drew={(line, box) => {
            setMine(line)
            void mac.ask('drewRound', line, box)
          }}
        />
      )}
    </>
  )
}

createRoot(document.getElementById('page')!).render(<TheGlass />)
