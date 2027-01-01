import { isPerson } from '@kakite/core/memory/keeping'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { cameraHints } from '../data/app-examples.ts'
import { useThings } from '../use/things.ts'
import { useLook } from '../use/look.ts'
import { AppSentence } from '../parts/app-mark.tsx'
import { useSuggestions } from '../use/offers.ts'
import { useWays } from '../use/me.ts'

const dwellMs = 4400
// Rank only examples the current connections permit. Permissions, disconnections and failures
// are live, even if the account changes while the camera is still opening.
export function AppIdeas({ paused, children }: { paused: boolean; children: (idea?: ReactNode) => ReactNode }) {
  const suggestions = useSuggestions()
  const { apps, remembered, stale, fault } = useThings()
  const { apps: defaults, remembers } = useWays()
  const used = useMemo(() => {
    const times = new Map<string, number>()
    if (remembers)
      for (const one of remembered) {
        if (one.stuck || one.waiting || !isPerson(one) || one.body.quiet) continue
        for (const { key, times: n } of one.body.at ?? []) if (key && n > 0) times.set(key, n + (times.get(key) ?? 0))
      }
    return times
  }, [remembered, remembers])
  const available = cameraHints(stale || fault ? [] : apps, defaults)
  const order = [...available.keys()].toSorted((a, b) => (used.get(b) ?? 0) - (used.get(a) ?? 0))
  const [index, move] = useState(0)
  const at = order.findIndex((key, i) => i >= index && available.has(key))
  const key = order[at],
    idea = key && available.get(key)
  const more = at >= 0 && order.slice(at + 1).some((next) => available.has(next))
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
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wait)
    }
  }, [at, more, paused, still, suggestions])
  if (!idea || !suggestions) return children()
  return children(
    <span key={key} className="app-idea" aria-live="off">
      <AppSentence parts={idea} />
    </span>,
  )
}
