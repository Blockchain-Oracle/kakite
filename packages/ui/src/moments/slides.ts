// Rows that change places go there, so nobody has to look for the one they just saw. Measured where they really are, after React drew them. After FLIP (Paul Lewis).
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { reduced } from '../use/reduced.ts'

const GOES_MS = 460,
  COMES_MS = 620,
  /** A new one comes from under who's in front. */ FROM_PX = -34

/** Each child says who it is in `data-key`. */
export function useSlides(rowsRef: RefObject<HTMLElement | null>) {
  const was = useRef<ReadonlyMap<string, number>>(new Map())
  useLayoutEffect(() => {
    const all = [...(rowsRef.current?.children ?? [])].flatMap((its) =>
      its instanceof HTMLElement && its.dataset.key ? [{ its, key: its.dataset.key, top: its.offsetTop }] : [],
    )
    for (const { its, key, top } of all) {
      const before = was.current.get(key)
      if (before === top || reduced()) continue
      const isNew = before === undefined
      its.animate(
        [
          { transform: `translateY(${isNew ? FROM_PX : before - top}px)`, ...(isNew && { opacity: 0 }) },
          { transform: 'none', ...(isNew && { opacity: 1 }) },
        ],
        {
          duration: isNew ? COMES_MS : GOES_MS,
          easing: getComputedStyle(its).getPropertyValue('--spring') || 'ease-out',
        },
      )
    }
    was.current = new Map(all.map(({ key, top }) => [key, top]))
  })
}
