// What somebody does in the first moment, before the page can do anything with it: they type, press Enter, or press a button. On a slow phone that's seconds.
// It's held, and done as soon as the page is awake. Without this, Enter would load the page anew and their words would be gone.
import { useLayoutEffect } from 'react'
import { HELD } from './look-before.ts'

type Early = { did: HTMLElement[]; stop: () => void }
type Box = HTMLInputElement | HTMLTextAreaElement
const early = () => (window as unknown as Partial<Record<typeof HELD, Early>>)[HELD]

const TYPED_IN = 'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], textarea'
/** Past React, which only hears of a change it can see. */
function put(box: Box, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, 'value')!.set!.call(box, value)
  box.dispatchEvent(new Event('input', { bubbles: true }))
}
const nap = () => new Promise((go) => { setTimeout(go) })

async function goOn({ did, stop }: Early, typed: [Box, string][], picked: HTMLSelectElement[]) {
  for (const [box, value] of typed) if (box.isConnected && (box.value === value || !box.value)) { put(box, ''); put(box, value) }
  for (const one of picked) one.dispatchEvent(new Event('change', { bubbles: true }))
  stop()
  // One after another, because the second may need what the first one changed.
  for (const one of did) { await nap(); if (one instanceof HTMLFormElement) { if (one.isConnected) one.requestSubmit() } else if (one.isConnected) one.click() }
}

/** In the outermost part of every page that has something to press or type in. */
export function useWhatCameEarly() {
  // Looked at before anything is drawn anew: that would empty the box they've typed in.
  useLayoutEffect(() => {
    const held = early()
    if (!held) return
    const typed = [...document.querySelectorAll<Box>(TYPED_IN)].flatMap((box): [Box, string][] => (box.value && box.value !== box.defaultValue ? [[box, box.value]] : []))
    const picked = [...document.querySelectorAll('select')].filter(({ options }) => [...options].some(({ selected, defaultSelected }) => defaultSelected && !selected))
    // Everything else on the page listens by then.
    const timer = setTimeout(() => { delete (window as unknown as Partial<Record<typeof HELD, Early>>)[HELD]; void goOn(held, typed, picked) })
    return () => clearTimeout(timer)
  }, [])
}
