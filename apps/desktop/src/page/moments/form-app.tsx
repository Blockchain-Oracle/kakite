// A page with a form on it, behind the notch. What the Mac writes there, the rings on what's theirs, and the line under every box Kakite asks about.
import { Held } from '@kakite/ui/parts/held'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Box } from '@kakite/core/asking/seeing'
import type { ALibrary, PretendForm } from './outside/form.ts'
import type { AskedOfMac } from './outside/mac.ts'

const placeOf = (one: Element): Box => {
  const { left, top, width, height } = one.getBoundingClientRect()
  return [left, top, width, height]
}
const isEmpty = (now?: string) => !now || now === 'off'

export function FormApp({ name, form }: { name: string; form: ALibrary }) {
  const its = useSyncExternalStore(form.page.hear, form.page.now)
  useEffect(() => {
    const hears = (event: Event) => form.follows((event as CustomEvent<AskedOfMac>).detail)
    window.parent.addEventListener('asked-of-mac', hears)
    return () => window.parent.removeEventListener('asked-of-mac', hears)
  }, [form])
  // Once it's sent, something else stands there.
  return <Page key={its.pieces.length} name={name} {...its} />
}

function Page({ name, title, pieces, yours, isAsked }: PretendForm & { name: string }) {
  const pageRef = useRef<HTMLFormElement>(null),
    [places, setPlaces] = useState<Box[]>([]),
    /** Each with its name. */ [whole, setWhole] = useState<Box[]>([])
  useLayoutEffect(() => {
    const all = [...(pageRef.current?.querySelectorAll('[data-piece]') ?? [])]
    setPlaces(all.map(placeOf))
    setWhole(all.map((one) => placeOf(one.closest('label') ?? one)))
  }, [])
  const left = yours.flatMap((piece, i) => (isEmpty(pieces[piece]?.now) ? [{ piece, number: i + 1 }] : [])),
    empty = pieces.flatMap(({ is, now }, piece) => (is === 'box' && isEmpty(now) ? [piece] : [])),
    at = (piece: number): Box => places[piece] ?? [0, 0, 0, 0]
  return (
    <>
      <h1>
        {name} <small>{title}</small>
      </h1>
      <form ref={pageRef}>
        {pieces.map(({ is, words, now }, i) =>
          is === 'heading' ? (
            <h2 key={words} data-piece={i}>
              {words}
            </h2>
          ) : is === 'button' ? (
            <button key={words} type="button" data-piece={i}>
              {words}
            </button>
          ) : (
            <label key={words} data-is={is}>
              {is === 'checkbox' ? (
                <input type="checkbox" readOnly checked={now === 'on'} data-piece={i} />
              ) : (
                <input readOnly value={now} data-piece={i} />
              )}
              <span>{words}</span>
            </label>
          ),
        )}
      </form>
      {isAsked && places.length > 0 && <Held how="asks" lines={empty.map(at)} />}
      {left.length > 0 && (
        <Held how="yours" lines={left.map(({ piece }) => whole[piece]!)} numbers={left.map(({ number }) => number)} />
      )}
    </>
  )
}
