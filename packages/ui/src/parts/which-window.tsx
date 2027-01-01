// Which window this part stands in: where you are in it, how you go somewhere, and where what opens has to open.
// The notch, Kakite's window and the web's small window are three pages. A list opened in the wrong one can't be pressed.
import { addressOf, whereIs, type Where } from '@kakite/core/places'
import { createContext, use, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react'

type Moves = { path: string; go: (path: string, replace?: boolean) => void }
/** `opensIn` is `null` while the place for it isn't drawn yet, and Base UI waits for it. `undefined` would mean document.body. */
type Its = Moves & { opensIn: HTMLElement | null | undefined; isNotch: boolean }
const WindowContext = createContext<Its>({ path: '/', go: () => {}, opensIn: undefined, isNotch: false })

/** Once for each window, around all of it. The web, the Mac and the notch each move in their own way, so they hand that in. */
export function WindowProvider({
  path,
  go,
  isNotch,
  children,
}: Partial<Moves> & {
  /** The black shape at the top. There's only room for what counts right now. */ isNotch?: boolean
  children: ReactNode
}) {
  const above = use(WindowContext),
    [opensIn, setOpensIn] = useState<HTMLElement | null>(null)
  return (
    <WindowContext value={{ path: path ?? above.path, go: go ?? above.go, opensIn, isNotch: isNotch ?? above.isNotch }}>
      {children}
      <div className="over-page" ref={setOpensIn} />
    </WindowContext>
  )
}
export const useOpensIn = () => use(WindowContext).opensIn
export const useIsNotch = () => use(WindowContext).isNotch

const HOME: Where = { place: 'home', inside: [] }
export function useWhere() {
  const { path, go } = use(WindowContext)
  return { ...(whereIs(path) ?? HOME), path, go }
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
  const { go } = use(WindowContext),
    address = addressOf(...to)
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
