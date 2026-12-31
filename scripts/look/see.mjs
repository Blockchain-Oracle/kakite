// What a person sees on a page: every word with its look, and everything that can be pressed. The prototype's own frame isn't part of the design.
import { sleep } from './browser.mjs'

function lookAround() {
  const frame = '.try, .menubar, .browser, .dock, .out, [aria-hidden=true], nextjs-portal'
  const room = document.querySelector('.room, .win, #win') ?? document.body,
    box = room.getBoundingClientRect()
  const tidy = (text) => text.replace(/\s+/g, ' ').replace(/’/g, "'").trim()
  const isSeen = (el) => {
    if (el.closest(frame)) return false
    const { width, height, bottom, top } = el.getBoundingClientRect()
    return (
      width > 1 &&
      height > 1 &&
      bottom > 0 &&
      top < innerHeight &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
  }
  // The marker repeats your words for the eye only.
  const heard = (el) => {
    if (!el.querySelector('[aria-hidden=true]')) return el.innerText ?? ''
    const copy = el.cloneNode(true)
    for (const one of copy.querySelectorAll('[aria-hidden=true]')) one.remove()
    return copy.textContent
  }
  const words = {},
    whole = 'h1, h2, button, a'
  for (const el of document.body.querySelectorAll(
    'h1, h2, h3, p, b, button, a, label, small, span, li, input, textarea, div',
  )) {
    if (!el.matches(whole) && el.closest(whole)) continue
    const own = tidy(
      el.matches(whole)
        ? heard(el)
        : [...el.childNodes]
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.data)
            .join(' '),
    )
    if (!own || own.length > 120 || own in words || !isSeen(el)) continue
    const { fontFamily, fontWeight, fontSize, color } = getComputedStyle(el),
      { x, y, width, height } = el.getBoundingClientRect()
    words[own] = {
      // The prototype has shorter names for the same two fonts.
      font: fontFamily
        .split(',')[0]
        .replaceAll('"', '')
        .replace(/^SN$/, 'SN Pro')
        .replace('Hedvig Serif', 'Hedvig Letters Serif'),
      weight: fontWeight,
      size: Math.round(Number.parseFloat(fontSize) * 10) / 10,
      colour: color,
      box: [x - box.x, y - box.y, width, height].map(Math.round),
    }
  }
  const buttons = [...document.querySelectorAll('button, a[href], [role=button], input, textarea, select')]
    .filter(isSeen)
    .map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect(),
        middle = [x + width / 2, y + height / 2],
        top = document.elementFromPoint(...middle)
      const reaches =
        !top ||
        el.contains(top) ||
        top.closest('button, a, label') === el ||
        (top.closest('label')?.contains(el) ?? false)
      return {
        name: tidy(el.getAttribute('aria-label') || heard(el) || el.placeholder || el.tagName.toLowerCase()).slice(
          0,
          60,
        ),
        middle,
        off: Boolean(el.disabled),
        under: reaches ? '' : String(top.className?.baseVal ?? top.className) || top.tagName.toLowerCase(),
      }
    })
  return { words, press: buttons, height: box.height }
}
export const LOOK = `(${lookAround})()`
export const see = (page) => page.run(LOOK)

/** Presses like a person: at the middle of the button, on whatever lies on top there. Says what went wrong, or nothing. */
export async function press(page, name) {
  const { press: all } = await see(page),
    wanted = name.toLowerCase()
  const it =
    all.find((one) => one.name.toLowerCase() === wanted) ?? all.find((one) => one.name.toLowerCase().startsWith(wanted))
  if (!it) return `there is no “${name}”`
  const now = () => page.run('document.body.innerText + location.href + document.querySelectorAll("*").length')
  const before = await now()
  await page.click(...it.middle)
  for (let i = 0; i < 12; i++) {
    await sleep(120)
    if ((await now()) !== before) return ''
  }
  return `“${it.name}” did nothing${it.off ? ': it is off' : it.under ? `: “${it.under}” lies on top of it` : ''}`
}
