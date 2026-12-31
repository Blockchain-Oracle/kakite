import { useEffect, useState, type ReactNode } from 'react'
import { cameraHints } from '../data/app-examples.ts'
import { useThings } from '../data/things.ts'
import { useLook } from '../data/look.ts'
import { useWays } from '../data/me.ts'
import { AppSentence } from '../parts/app-mark.tsx'
import { useSuggestions } from '../data/local.ts'

const dwellMs = 4400
// Freeze only the order at entry. Permissions, disconnections and failures
// are live, even if the account changes while the camera is still opening.
export function AppIdeas({ paused, children }: { paused: boolean; children: (idea?: ReactNode) => ReactNode }) {
  const suggestions = useSuggestions()
  const { apps, stale, fault } = useThings()
  const defaults = useWays().apps
  const [frozen, freeze] = useState<string[]>()
  const available = cameraHints(stale || fault ? [] : apps, defaults)
  const order = frozen ?? [...available.keys()]
  if (!frozen && !stale && !fault && order.length) freeze(order)
  const [index, move] = useState(0)
  const at = order.findIndex((key, i) => i >= index && available.has(key))
  const key = order[at], idea = key && available.get(key)
  const more = at >= 0 && order.slice(at + 1).some(next => available.has(next))
  const [systemStill, reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const still = useLook().still || systemStill
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => reduce(media.matches)
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])
  useEffect(() => {
    if (paused || !more || still || !suggestions) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(() => move(at + 1), dwellMs)
    }
    wait()
    document.addEventListener('visibilitychange', wait)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', wait) }
  }, [at, more, paused, still, suggestions])
  if (!idea || !suggestions) return children()
  return children(<span key={key} className="app-idea" aria-live="off"><AppSentence parts={idea} /></span>)
}
