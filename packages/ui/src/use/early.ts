// What somebody does in the first moment, before the page can do anything with it: they type, press Enter, or press a button. On a slow phone that's seconds.
// It's held, and done as soon as the page is awake. Without this, Enter would load the page anew and their words would be gone.
import { useLayoutEffect } from 'react'
import { HELD } from '../engine/before.ts'

type Box = HTMLInputElement | HTMLTextAreaElement
/** What they pressed, and for a form what stood in it then. */
type Early = { did: [HTMLElement, [Element, string][] | undefined][]; stop: () => void }
const early = () => (window as unknown as Partial<Record<typeof HELD, Early>>)[HELD]

const TYPED_IN =
  'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], textarea'
/** Past React, which only hears of a change it can see. */
function put(box: Box, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, 'value')!.set!.call(box, value)
  box.dispatchEvent(new Event('input', { bubbles: true }))
}
const isBox = (one: Element): one is Box => one.matches(TYPED_IN)
const nap = () =>
  new Promise((go) => {
    setTimeout(go)
  })

async function goOn(did: Early['did']) {
  // One after another, because the second may need what the first one changed.
  for (const [one, had = []] of did) {
    await nap()
    if (!one.isConnected) continue
    if (one instanceof HTMLFormElement) await sendAsItWas(one, had)
    else one.click()
  }
}
/** They may have gone on typing after Enter. That stays in the box, as it would have on a page that was awake. */
async function sendAsItWas(form: HTMLFormElement, had: [Element, string][]) {
  const since = had.flatMap(([box, was]): { box: Box; was: string; now: string }[] =>
    isBox(box) && box.isConnected && box.value !== was ? [{ box, was, now: box.value }] : [],
  )
  for (const { box, was } of since) put(box, was)
  if (since.length) await nap()
  form.requestSubmit()
  if (since.length) await nap()
  for (const { box, was, now } of since)
    if (box.isConnected) put(box, !box.value && now.startsWith(was) ? now.slice(was.length).trimStart() : now)
}

/** In the outermost part of every page that has something to press or type in. */
export function useWhatCameEarly() {
  // All in this one step. A moment earlier the page doesn't know what they typed, and a moment later it has drawn itself anew, with an empty box.
  useLayoutEffect(() => {
    const held = early()
    if (!held) return
    delete (window as unknown as Partial<Record<typeof HELD, Early>>)[HELD]
    const typed = [...document.querySelectorAll<Box>(TYPED_IN)].flatMap((box): [Box, string][] =>
      box.value && box.value !== box.defaultValue ? [[box, box.value]] : [],
    )
    const picked = [...document.querySelectorAll('select')].filter(({ options }) =>
      [...options].some(({ selected, defaultSelected }) => defaultSelected && !selected),
    )
    held.stop()
    for (const [box, value] of typed) {
      put(box, '')
      put(box, value)
    }
    for (const one of picked) one.dispatchEvent(new Event('change', { bubbles: true }))
    // Everything else on the page listens by then.
    if (held.did.length) setTimeout(() => void goOn(held.did))
  }, [])
}
