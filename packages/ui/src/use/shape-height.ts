import { useLayoutEffect, useState, type RefObject } from 'react'

/** How tall it has become by what's in it, so it can grow there smoothly. On a phone the short notes stand on top of the shape, so the page knows it too. */
export function useShapeHeight(inside: RefObject<HTMLElement | null>) {
  const [height, setHeight] = useState<number>()
  useLayoutEffect(() => {
    if (!inside.current) return
    const page = document.documentElement
    const look = new ResizeObserver(([seen]) => {
      const tall = seen?.borderBoxSize[0]?.blockSize
      setHeight(tall)
      page.style.setProperty('--shape-height', `${tall ?? 0}px`)
    })
    look.observe(inside.current)
    return () => {
      look.disconnect()
      page.style.removeProperty('--shape-height')
    }
  }, [inside])
  return height
}
