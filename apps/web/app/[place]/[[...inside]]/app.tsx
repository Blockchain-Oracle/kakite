'use client'
import { Kakite } from '@kakite/ui/kakite'
import { usePathname } from 'next/navigation'

/** The browser's own history, so nothing is asked from the server on the way: everything is already here. */
const go = (path: string, replace = false) => {
  if (path !== location.pathname) history[replace ? 'replaceState' : 'pushState'](null, '', path)
}

export const App = () => <Kakite path={usePathname()} go={go} />
