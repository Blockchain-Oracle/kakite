// Somebody else's app behind the notch: a letter they only read, or their own words in a box. What the Mac does to it happens here too:
// the marks on the words they selected, the drawings, and the words that go in. Where a line stands, the page itself knows.
import '@kakite/ui/look.css'
import './app.css'
import type { HeldHow } from '@kakite/core/asking/held'
import type { Box, Mark, Piece, Placed } from '@kakite/core/asking/seeing'
import { Drawn } from '@kakite/ui/parts/drawn'
import { Held } from '@kakite/ui/parts/held'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { AskedOfMac } from './outside/mac.ts'

/** Two pieces of the same line: no more apart than this. */
const SAME_LINE = 6
/** Where each line of these words stands on the page. */
function linesOf(page: HTMLElement, words: string): Box[] {
  for (const one of page.querySelectorAll('p')) {
    const text = one.firstChild,
      at = one.textContent.indexOf(words)
    if (!text || at < 0) continue
    const range = document.createRange()
    range.setStart(text, at)
    range.setEnd(text, at + words.length)
    const lines: Box[] = []
    for (const { left, top, width, height } of range.getClientRects()) {
      const last = lines.at(-1)
      if (last && Math.abs(last[1] - top) < SAME_LINE) last[2] = left + width - last[0]
      else lines.push([left, top, width, height])
    }
    return lines
  }
  return []
}

export function PretendApp({ name, says, selected }: { name: string; says: string[]; selected?: string | undefined }) {
  const pageRef = useRef<HTMLElement>(null)
  const [all, setAll] = useState(says),
    [its, setIts] = useState(selected),
    [held, setHeld] = useState<{ how: HeldHow; part?: string | undefined }>(),
    [lines, setLines] = useState<Box[]>([]),
    [drawn, setDrawn] = useState<Placed[]>([])
  const piecesRef = useRef<Piece[]>([])
  const heard = useEffectEvent(({ name: what, with_, answer }: AskedOfMac) => {
    if (what === 'mark') {
      const [how, part] = with_ as [HeldHow | null, string | undefined]
      setHeld(how ? { how, part } : undefined)
    }
    if (what === 'put' && answer === 'in') {
      const [words, goes] = with_ as [string, string]
      if (goes === 'there') return setAll([...all, words])
      setAll(all.map((one) => (its ? one.replace(its, words) : one)))
      setIts(words)
    }
    if (what === 'look') piecesRef.current = (answer as { pieces?: Piece[] } | undefined)?.pieces ?? []
    if (what === 'wipe') setDrawn([])
    if (what === 'draw') {
      const [marks] = with_ as [Mark[]]
      setDrawn(
        marks.flatMap(({ piece, words, box, ...mark }): Placed[] => {
          const on = words ?? (piece === undefined ? undefined : piecesRef.current[piece]?.words),
            at = box ?? (on && pageRef.current ? linesOf(pageRef.current, on)[0] : undefined)
          return at ? [{ ...mark, box: at }] : []
        }),
      )
    }
  })
  useEffect(() => {
    const hears = (event: Event) => heard((event as CustomEvent<AskedOfMac>).detail)
    window.parent.addEventListener('asked-of-mac', hears)
    return () => window.parent.removeEventListener('asked-of-mac', hears)
  }, [])
  const words = held?.part ?? its
  useLayoutEffect(() => {
    if (pageRef.current) setLines(words && all.length ? linesOf(pageRef.current, words) : [])
  }, [words, all])
  return (
    <>
      <h1>{name}</h1>
      <main ref={pageRef}>
        {all.map((one) => (
          <p key={one}>{one}</p>
        ))}
      </main>
      {held && <Held key={held.how} how={held.how} lines={lines} />}
      {drawn.length > 0 && <Drawn marks={drawn} width={innerWidth} height={innerHeight} />}
    </>
  )
}
export const showApp = (app: Parameters<typeof PretendApp>[0]) =>
  createRoot(document.getElementById('page')!).render(<PretendApp {...app} />)
