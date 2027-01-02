// Somebody else's app behind the notch: a letter they only read, or their own words in a box. What the Mac does to it happens here too:
// the marks on the words they selected, the drawings, and the words that go in. Where a line stands, the page itself knows.
import '@kakite/ui/look.css'
import './app.css'
import type { HeldHow, Leaving } from '@kakite/core/asking/held'
import type { Box, Mark, Piece, Placed } from '@kakite/core/asking/seeing'
import type { Presses } from '@kakite/core/deeds/pressing'
import { Drawn } from '@kakite/ui/parts/drawn'
import { Held } from '@kakite/ui/parts/held'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FormApp } from './form-app.tsx'
import type { Moment } from './moment.ts'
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

export function PretendApp({ name, says, selected, isRight, box: lies, about }: NonNullable<Moment['behind']>) {
  const pageRef = useRef<HTMLElement>(null),
    boxRef = useRef<HTMLElement>(null)
  const [all, setAll] = useState(says),
    [its, setIts] = useState(selected),
    [held, setHeld] = useState<
      { how: HeldHow; part?: string | undefined; lines?: Box[]; strong?: Box[] } & Partial<Leaving>
    >(),
    [written, setWritten] = useState(lies),
    [isLit, setIsLit] = useState(false),
    [lines, setLines] = useState<Box[]>([]),
    [drawn, setDrawn] = useState<Placed[]>([])
  const piecesRef = useRef<Piece[]>([])
  const heard = useEffectEvent(({ name: what, with_, answer }: AskedOfMac) => {
    if (what === 'mark') {
      const [how, part] = with_ as [HeldHow | null, string | undefined]
      setHeld(how ? { how, part } : undefined)
    }
    if (what === 'presses') {
      const [name_, [, how]] = with_ as [keyof Presses, unknown[]]
      // The clock in here is the real one, and Kakite's is from that evening.
      if (name_ === 'leaves')
        setHeld(how ? { how: 'leaves', part: written, ...(how as Leaving), since: Date.now() } : undefined)
      if (name_ === 'light') setIsLit(true)
      if (name_ === 'forget') setIsLit(false)
      if (name_ === 'how' && answer !== 'ready') {
        setIsLit(false)
        if (answer === 'changed') setWritten(`${lies} Do you`)
        if (answer === 'another') setWritten('')
      }
      if (name_ === 'press') {
        setIsLit(false)
        setWritten('')
        setAll([...all, written!])
      }
    }
    if (what === 'put' && answer === 'in') {
      const [words, goes] = with_ as [string, string]
      if (goes === 'there') {
        setIts(words)
        return setAll([...all, words])
      }
      setAll(all.map((one) => (its ? one.replace(its, words) : one)))
      setIts(words)
    }
    if (what === 'look') piecesRef.current = (answer as { pieces?: Piece[] } | undefined)?.pieces ?? []
    if (what === 'wipe') setDrawn([])
    // The line under what an offer is about. On a Mac the main program draws it by itself.
    if (what === 'offerVisible') {
      const [, , isVisible] = with_ as [number, string, boolean]
      setHeld(isVisible && about ? { how: 'asks', part: about } : undefined)
    }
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
  const signs = useEffectEvent((what: 'selected' | 'letter' | null, part?: string) => {
    const page = pageRef.current
    if (!what || !page) {
      setHeld((now) => (now?.how === 'signs' ? undefined : now))
      return null
    }
    const these = (what === 'selected' ? (its ?? '').split('\n') : all.filter((one) => one !== about)).flatMap((one) =>
        linesOf(page, one),
      ),
      strong = part ? linesOf(page, part) : []
    setHeld({ how: 'signs', lines: these, strong })
    if (!these.length) return null
    const left = Math.min(...these.map(([x]) => x)),
      top = Math.min(...these.map(([, y]) => y))
    return {
      box: [
        left,
        top,
        Math.max(...these.map(([x, , w]) => x + w)) - left,
        Math.max(...these.map(([, y, , h]) => y + h)) - top,
      ] satisfies Box,
      isMarked: !part || strong.length > 0,
    }
  })
  useEffect(() => {
    window.parent.signsBehind = (what, part) => signs(what, part)
    return () => {
      delete window.parent.signsBehind
    }
  }, [])
  const words = held?.part ?? its
  useLayoutEffect(() => {
    const page = held?.how === 'leaves' ? boxRef.current : pageRef.current
    if (page) setLines(words && all.length ? linesOf(page, words) : [])
  }, [words, all, held?.how])
  return (
    <>
      <h1>{name}</h1>
      <main ref={pageRef} data-right={isRight || undefined}>
        {all.map((one) => (
          <p key={one}>{one}</p>
        ))}
      </main>
      {written !== undefined && (
        <footer ref={boxRef}>
          <p>{written}</p>
          <button type="button" data-lit={isLit || undefined}>
            Send
          </button>
        </footer>
      )}
      {held && <Held key={held.how} {...held} lines={held.lines ?? lines} />}
      {drawn.length > 0 && <Drawn marks={drawn} width={innerWidth} height={innerHeight} />}
    </>
  )
}
export const showApp = (app: Parameters<typeof PretendApp>[0]) =>
  createRoot(document.getElementById('page')!).render(
    app.form ? <FormApp name={app.name} form={app.form} /> : <PretendApp {...app} />,
  )
