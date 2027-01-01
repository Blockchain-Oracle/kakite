// What a person sees, on a page and in every frame of it: each word with its look and its place, and everything that can be pressed.
// Somebody else's apps, the desk and the prototype's own bar aren't part of the design.

function lookAround() {
  const NOT_OURS =
    '.try, #bar, #drawer, #chips, .menubar, .browser, .dock, .out, article.win, .desk > *, #call, .file, #file, #fly, .lights, [aria-hidden=true], nextjs-portal, vite-error-overlay'
  /** Each word is measured from the black shape or from the window, whichever it's in. A desk of another size doesn't matter then. */
  const SHAPE = '#you, .you, .lid, .shape',
    BESIDE = '#lane, .lane, #plate, .pile, .stand'
  const tidy = (text) => text.replace(/\s+/g, ' ').replace(/[’‘]/g, "'").trim()
  const docs = [{ doc: document, x: 0, y: 0 }]
  for (const { doc, x, y } of docs)
    for (const frame of doc.querySelectorAll('iframe')) {
      const box = frame.getBoundingClientRect()
      if (
        frame.contentDocument &&
        box.width &&
        frame.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        docs.push({ doc: frame.contentDocument, x: x + box.x, y: y + box.y, frame })
    }
  const words = {},
    press = [],
    broken = [],
    /** Read as one sentence, also where every word has its own box so that it can fly. */
    WHOLE = 'h1, h2, button, a, .text, .said-by-you, .theirs, .exact',
    /** Only said to somebody who can't see the screen. */
    UNSEEN = '[aria-hidden=true], .sr'
  let missing = [],
    hasIt = true,
    onlyShape = false
  for (const { doc, frame } of docs) {
    const view = doc.defaultView
    if (view.bench) {
      broken.push(...view.bench.wrong)
      missing.push(...view.bench.missing)
      hasIt &&= view.bench.hasIt
      onlyShape ||= view.bench.onlyShape
    }
    if (docs.length > 1 && !frame) continue
    // Of a page that lies over another one only what isn't cut away can be seen.
    const cutTo = frame?.classList.contains('over')
      ? '#you, .you, #lane, .lane, #plate, .pile, .dialog, dialog'
      : undefined
    const isSeen = (el) => {
      if (el.closest(NOT_OURS) || (cutTo && !el.closest(cutTo))) return false
      const { width, height, bottom, top, left, right } = el.getBoundingClientRect()
      return (
        width > 1 &&
        height > 1 &&
        bottom > 0 &&
        right > 0 &&
        top < view.innerHeight &&
        left < view.innerWidth &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
    }
    const placeOf = (el) => {
      const { x, y, width, height } = el.getBoundingClientRect(),
        shape = el.closest(SHAPE) ?? (el.closest(BESIDE) && doc.querySelector(SHAPE)),
        room = shape ? undefined : (doc.querySelector('#win, .kw, .talk.on, #talk, .kpage, .kakite') ?? doc.body),
        from = (shape ?? room).getBoundingClientRect()
      return {
        in: shape ? 'shape' : 'window',
        box: [shape ? x - from.x - from.width / 2 : x - from.x, y - from.y, width, height].map(Math.round),
      }
    }
    // The marker repeats your words for the eye only.
    const heard = (el) => {
      if (!el.querySelector(UNSEEN)) return el.innerText ?? ''
      const copy = el.cloneNode(true)
      for (const one of copy.querySelectorAll(UNSEEN)) one.remove()
      return copy.textContent
    }
    for (const el of doc.body.querySelectorAll(
      'h1, h2, h3, p, b, button, a, label, small, span, li, input, textarea, div',
    )) {
      if (!el.matches(WHOLE) && el.closest(WHOLE)) continue
      const own = tidy(
        el.matches(WHOLE)
          ? heard(el)
          : [...el.childNodes]
              .filter((node) => node.nodeType === 3)
              .map((node) => node.data)
              .join(' '),
      )
      if (!own || own.length > 160 || own in words || !isSeen(el)) continue
      const { fontFamily, fontWeight, fontSize, color } = view.getComputedStyle(el)
      words[own] = {
        // The prototype has a shorter name for the same letters.
        font: fontFamily
          .split(',')[0]
          .replaceAll(/["']/g, '')
          .replace(/^SN$/, 'SN Pro')
          .replace('Hedvig Serif', 'Hedvig Letters Serif'),
        weight: fontWeight,
        size: Math.round(Number.parseFloat(fontSize) * 10) / 10,
        colour: color,
        ...placeOf(el),
      }
    }
    for (const el of doc.querySelectorAll('button, a[href], [role=button], [role=switch], input, textarea, select')) {
      if (!isSeen(el)) continue
      const { x, y, width, height } = el.getBoundingClientRect(),
        top = doc.elementFromPoint(x + width / 2, y + height / 2)
      const reaches =
        !top || el.contains(top) || top.closest('button, a, label') === el || top.closest('label')?.contains(el)
      if (el.matches('.exact, .text')) continue
      press.push({
        name: tidy(el.getAttribute('aria-label') || heard(el) || el.placeholder || el.tagName.toLowerCase()).slice(
          0,
          60,
        ),
        in: placeOf(el).in,
        under: reaches ? '' : String(top.className?.baseVal ?? top.className) || top.tagName.toLowerCase(),
      })
    }
  }
  return { words, press, broken, missing: [...new Set(missing)], hasIt, onlyShape }
}
export const LOOK = `(${lookAround})()`
export const see = (page) => page.run(LOOK)
