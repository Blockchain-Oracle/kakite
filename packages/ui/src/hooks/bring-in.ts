/** Into sight, and no further than that. Gives nothing back: Chrome answers a scroll with a promise, and React would take that for a clean-up. */
export function bringIn(element: Element | null) {
  element?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
/** On a phone, the bar with the jobs stands over the last bit of the page. */
export const ABOVE_BAR = 'scroll-mb-[calc(var(--bar,0px)+5rem)]'
