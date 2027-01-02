// The talk's page and the black that hangs over it. On the Mac they're two windows: the page lies somewhere on the screen, and the black hangs from the camera. So each says where it is, and the other makes room.
import type { Page } from '@kakite/core/talk/who-stands-where'
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import { device } from '../engine/device.ts'
import type { Black } from '../engine/stage.ts'
import { useEngine } from '../use/provider.tsx'
import { useStore } from '../use/store.ts'

/** Nobody tells a page that its window was moved. */
const LOOKS_MS = 400
/** In a browser the page and the black are in the same window. On the Mac the screen is what they share. */
const corner = () => (device().over ? { x: window.screenX, y: window.screenY } : { x: 0, y: 0 })

/** Says where the page is as long as it's open, and how much of it lies under the black. */
export function useUnderBlack(page: RefObject<HTMLElement | null>) {
  const engine = useEngine(),
    black = useStore(engine.stage.black),
    [at, setAt] = useState<Page>()
  useLayoutEffect(() => {
    const { page: told } = engine.stage
    const look = () => {
      const its = page.current?.getBoundingClientRect()
      if (!its) return
      const { x, y } = corner(),
        now: Page = { left: x + its.left, right: x + its.right, top: y + its.top, height: its.height },
        was = told.now()
      if (was && SIDES.every((side) => Math.abs(was[side] - now[side]) < 1)) return
      told.set(now)
      setAt(now)
    }
    look()
    const again = setInterval(look, LOOKS_MS),
      sees = new ResizeObserver(look)
    if (page.current) sees.observe(page.current)
    return () => {
      clearInterval(again)
      sees.disconnect()
      told.set(undefined)
    }
  }, [engine, page])
  return at && black ? covers(black, at) : 0
}
const SIDES = ['left', 'right', 'top', 'height'] as const
/** Nothing, when the page lies beside it or below it. */
const covers = (black: Black, page: Page) =>
  black.right <= page.left || black.left >= page.right ? 0 : Math.max(0, Math.round(black.bottom - page.top))

/** Whoever draws the black says where it ends. */
export function useTellsBlack(black: Black | undefined) {
  const engine = useEngine(),
    { left, right, bottom } = black ?? {}
  useEffect(() => {
    engine.stage.black.set(
      left === undefined || right === undefined || bottom === undefined ? undefined : { left, right, bottom },
    )
  }, [engine, left, right, bottom])
  useEffect(() => () => engine.stage.black.set(undefined), [engine])
}
