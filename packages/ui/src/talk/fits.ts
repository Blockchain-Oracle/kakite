import { useEffect, useLayoutEffect, useRef } from 'react'

/** The largest letters the words still fit with. The box keeps its size, and what's in it carries `--big`. */
export function useFits<T extends HTMLElement>(most: number, least: number) {
  const box = useRef<T>(null)
  const fit = () => {
    const its = box.current,
      words = its?.firstElementChild as HTMLElement | null
    if (!its || !words) return
    const fitsAt = (size: number) => {
      its.style.setProperty('--big', `${size}px`)
      return words.offsetHeight <= its.clientHeight + 1 && words.scrollWidth <= its.clientWidth + 1
    }
    if (fitsAt(most)) return
    let fits = least,
      isTooMuch = most
    while (isTooMuch - fits > 1) {
      const half = Math.floor((fits + isTooMuch) / 2)
      if (fitsAt(half)) fits = half
      else isTooMuch = half
    }
    fitsAt(fits)
  }
  useLayoutEffect(fit)
  useEffect(() => {
    const sees = new ResizeObserver(fit)
    if (box.current) sees.observe(box.current)
    return () => sees.disconnect()
  })
  return box
}
