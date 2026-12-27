// The page turns out to be a Mac's screen. The Mac is really there from the start, scaled up until its screen
// covers the window, so nothing is ever swapped on the way. A small scroll decides which end to be at;
// the move there runs on its own clock, so it can't be left halfway.

const ZOOM_MS = 800
const LEAVE_AT = 0.05
const RETURN_AT = 0.03

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (n: number) => n * n * n * (n * (n * 6 - 15) + 10)
const mix = (from: number, to: number, part: number) => from + (to - from) * part

type Box = { x: number; y: number; w: number; h: number }
type Move = { el: HTMLElement; from: Box; to: Box; start: number; end: number; stretches: boolean }

/** "front" is the first screen, "between" the zoom, "mac" the whole Mac. */
export type Place = 'front' | 'between' | 'mac'

export function followZoom(section: HTMLElement, onPlace: (place: Place) => void) {
  const stage = section.querySelector<HTMLElement>('[data-zoom="stage"]')
  const mac = section.querySelector<HTMLElement>('[data-zoom="mac"]')
  const screen = section.querySelector<HTMLElement>('[data-zoom="screen"]')
  if (!stage || !mac || !screen) return () => {}

  const pairs = [...section.querySelectorAll<HTMLElement>('[data-goes-to]')].flatMap((el) => {
    const to = section.querySelector<HTMLElement>(`[data-place="${el.dataset['goesTo']}"]`)
    return to ? [{ el, to }] : []
  })
  let moves: Move[] = []
  let far = 1
  let now = -1
  let frame = 0
  let last = 0
  let place: Place | undefined

  const measure = () => {
    mac.style.transform = 'none'
    for (const { el } of pairs) el.style.transform = 'none'
    const edge = stage.getBoundingClientRect()
    const box = (el: HTMLElement): Box => {
      const { left, top, width: w, height: h } = el.getBoundingClientRect()
      return { x: left - edge.left + w / 2, y: top - edge.top + h / 2, w, h }
    }
    const lit = box(screen)
    const body = box(mac)
    far = Math.max(edge.width / lit.w, edge.height / lit.h) * 1.01
    // The one point that doesn't move when the screen goes from covering the window to its own place.
    const still = { x: (far * lit.x - edge.width / 2) / (far - 1), y: (far * lit.y - edge.height / 2) / (far - 1) }
    mac.style.transformOrigin = `${still.x - (body.x - body.w / 2)}px ${still.y - (body.y - body.h / 2)}px`
    moves = pairs.map(({ el, to }) => ({
      el,
      from: box(el),
      to: box(to),
      start: Number(el.dataset['from'] ?? 0),
      end: Number(el.dataset['until'] ?? 1),
      stretches: 'stretches' in el.dataset,
    }))
  }

  const paint = (part: number) => {
    const eased = smooth(part)
    mac.style.transform = part === 1 ? 'none' : `scale(${far ** (1 - eased)})`
    for (const { el, from, to, start, end, stretches } of moves) {
      const own = smooth(clamp((part - start) / (end - start)))
      const wide = (to.w / from.w) ** own
      const tall = stretches ? (to.h / from.h) ** own : wide
      el.style.transform = own === 0 ? 'none' : `translate(${mix(0, to.x - from.x, own)}px, ${mix(0, to.y - from.y, own)}px) scale(${wide}, ${tall})`
    }
    stage.style.setProperty('--zoom', part.toFixed(4))
  }

  const step = (time: number) => {
    const passed = Math.min(50, time - (last || time))
    last = time
    const scrolled = -section.getBoundingClientRect().top / innerHeight
    const aim = scrolled > (now > 0.5 ? RETURN_AT : LEAVE_AT) ? 1 : 0
    const reach = passed / ZOOM_MS
    now = now < 0 ? aim : now + Math.min(reach, Math.max(-reach, aim - now))
    paint(now)
    const next: Place = now === 0 ? 'front' : now === 1 ? 'mac' : 'between'
    if (next !== place) onPlace((place = next))
    frame = now === aim ? 0 : requestAnimationFrame(step)
    if (!frame) last = 0
  }
  const ask = () => {
    frame ||= requestAnimationFrame(step)
  }
  const refit = () => {
    measure()
    if (now >= 0) paint(now)
    ask()
  }

  refit()
  const resized = new ResizeObserver(refit)
  resized.observe(stage)
  addEventListener('scroll', ask, { passive: true })
  void document.fonts.ready.then(refit)
  return () => {
    cancelAnimationFrame(frame)
    resized.disconnect()
    removeEventListener('scroll', ask)
    mac.removeAttribute('style')
    stage.style.removeProperty('--zoom')
    for (const { el } of pairs) el.style.removeProperty('transform')
  }
}
