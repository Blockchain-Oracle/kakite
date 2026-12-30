// Something needs them, and they may be looking somewhere else: the edge of the page lights up, its name in the tab says how many wait, and a phone buzzes. Never a sound.
import { isOver } from '@kakite/core/cards'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useFilms } from '../data/films.ts'
import { useHeard } from '../data/home-sounds.ts'
import { useKnocks } from '../data/link-talk.ts'
import { isDraft } from '../data/making.ts'
import { isKind, useThings } from '../data/things.ts'
import { useWishes } from '../data/wishes.ts'
import { maybe } from './hears.tsx'
import { useAudience } from '../data/audience.ts'

/** Whoever pressed or typed a moment ago is looking at it already. */
const LOOKS_FOR_MS = 5_000
/** Twice, slowly. Three times in a second can make somebody ill. */
const LIT_MS = 3_200
const BUZZ = [220, 120, 220]
/** An iPhone's browser can't. There it comes with the app. */
export const buzz = (how: number[] = BUZZ) => { try { navigator.vibrate?.(how) } catch { /* a browser that was told not to */ } }

let touchedAt = 0
if (typeof document !== 'undefined') for (const what of ['pointerdown', 'keydown'] as const) document.addEventListener(what, () => { touchedAt = Date.now() }, { capture: true, passive: true })

/** Everything that waits for them, the way Home counts it. Things of one job count as one. */
export function useWaits() {
  const { things, cards, jobs, loading } = useThings(), films = useFilms(), wishes = useWishes()
  const asks = [...jobs.filter(({ stands }) => stands === 'asking' || stands === 'stuck').map(({ id }) => id), ...new Set(cards.filter((card) => card.doubt || !isOver(card)).map(({ id, group }) => group ?? id))]
  return { /** Kakite asks something, or won't go on without a yes. */ asks, count: asks.length + films.length + wishes.length + things.filter(isKind('note')).filter(isDraft).length, loading }
}

export function NeedsYou({ title }: { title: string }) {
  const { asks, count: waits, loading } = useWaits(), knocks = useKnocks(), count = waits + knocks.length, known = useRef<string[]>(undefined), [isLit, setIsLit] = useState(false), ids = loading ? undefined : [...asks, ...knocks.map(({ id }) => id)].join()
  const come = (now: string[]) => {
    // What waited already when the page opened is on Home, and it's no news.
    const isNew = known.current !== undefined && now.some((id) => !known.current!.includes(id))
    known.current = now
    if (!isNew || (!document.hidden && Date.now() - touchedAt < LOOKS_FOR_MS)) return
    buzz()
    setIsLit(true)
  }
  const comes = useEffectEvent(come)
  useEffect(() => { if (ids === undefined) return; const soon = setTimeout(() => comes(ids ? ids.split(',') : []), 0); return () => clearTimeout(soon) }, [ids])
  const { quiet } = useAudience()
  const [sound] = useHeard(), says = quiet ? 'Kakite' : sound ? maybe(sound) : `${count ? `(${count}) ` : ''}${title}`
  useEffect(() => { document.title = quiet ? 'Kakite' : `${says} · Kakite` }, [says, quiet])
  // Nobody saw it on a page that was behind another one. So it's lit when they come back.
  useEffect(() => {
    if (!isLit) return
    let over: ReturnType<typeof setTimeout> | undefined
    const seen = () => { clearTimeout(over); if (!document.hidden) over = setTimeout(() => setIsLit(false), LIT_MS) }
    seen()
    document.addEventListener('visibilitychange', seen)
    return () => { clearTimeout(over); document.removeEventListener('visibilitychange', seen) }
  }, [isLit])
  return isLit ? <div className="edge" aria-hidden /> : null
}
