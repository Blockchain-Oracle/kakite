// Where you are, and going somewhere. The web, the Mac and the phone each move in their own way, so they hand that in.
import { addressOf, whereIs, type Where } from '@kakite/core/places'
import { createContext, use, type ComponentProps, type MouseEvent } from 'react'

type Moving = { path: string; go: (path: string, replace?: boolean) => void }
export const MovingContext = createContext<Moving>({ path: '/', go: () => {} })

const HOME: Where = { place: 'home', inside: [] }

export function useWhere() {
  const { path, go } = use(MovingContext)
  return { ...(whereIs(path) ?? HOME), go }
}

const opensElsewhere = (press: MouseEvent) =>
  press.metaKey || press.ctrlKey || press.shiftKey || press.altKey || press.button !== 0

/** A real link, so it can be opened in a new tab, copied and read out. A plain press moves inside the app. */
export function Go({
  to,
  replace,
  onClick,
  children,
  ...rest
}: Omit<ComponentProps<'a'>, 'href'> & { to: Parameters<typeof addressOf>; replace?: boolean }) {
  const { go } = use(MovingContext)
  const address = addressOf(...to)
  return (
    <a
      {...rest}
      href={address}
      onClick={(press) => {
        onClick?.(press)
        if (opensElsewhere(press) || press.defaultPrevented) return
        press.preventDefault()
        go(address, replace)
      }}
    >
      {children}
    </a>
  )
}
