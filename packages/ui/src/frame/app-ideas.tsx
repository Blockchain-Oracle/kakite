import { useEffect, useState, type ReactNode } from 'react'
import { exampleFor } from '../data/app-examples.ts'
import { useThings } from '../data/things.ts'
import { useLook } from '../data/look.ts'
import { useWays } from '../data/me.ts'
import { AppMark } from '../parts/app-mark.tsx'
import { suggestionsAllowed } from '../data/local.ts'

const dwellMs = 4400
// Freeze only the order at entry. Permissions, disconnections and failures
// are live, even if the account changes while the camera is still opening.
export function AppIdeas({ paused, fallback }: { paused: boolean; fallback: ReactNode }) {
  const { apps, stale, fault } = useThings()
  const defaults = useWays().apps
  const [order] = useState(() => [...new Set(apps.map(app => app.app))])
  const [index, move] = useState(0)
  const available = stale || fault ? [] : apps.filter(app => exampleFor(app, defaults))
  const at = order.findIndex((slug, i) => i >= index && available.some(app => app.app === slug))
  const app = available.find(item => item.app === order[at])
  const more = at >= 0 && order.slice(at + 1).some(slug => available.some(item => item.app === slug))
  const [systemStill, reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const still = useLook().still || systemStill
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => reduce(media.matches)
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])
  useEffect(() => {
    if (paused || !more || still || !suggestionsAllowed()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(() => move(at + 1), dwellMs)
    }
    wait()
    document.addEventListener('visibilitychange', wait)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', wait) }
  }, [at, more, paused, still])
  if (!app || !suggestionsAllowed()) return fallback
  return <span key={app.id} className="app-idea" aria-live="off">
    <AppMark app={app.app} name={app.name} />{exampleFor(app, defaults)}
  </span>
}
