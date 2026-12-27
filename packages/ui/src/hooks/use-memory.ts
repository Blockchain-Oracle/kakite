import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { CallNow } from '@app/core/calls/desk'
import { talkInFront } from '@app/core/calls/front'
import { TALK_NOW_LETTERS } from '@app/core/constants/calls'
import type { Front } from '@app/core/front/contract'
import { onKeptChange } from '@app/core/kept/store'
import type { Line } from '@app/core/memory/contract'
import { daysAhead, worthKnowing } from '@app/core/memory/find'
import { keptLines, memoryNow } from '@app/core/memory/store'
import { plannedOn } from '@app/core/waiting/apps'
import { isKeeping, keepNow, keptNow, useKept } from './use-kept'
import { useStored } from './use-stored'

/** On unless they switched it off. Then nothing new is kept, and what's there isn't used. */
export const REMEMBERS = 'remembers'
export const remembersNow = () => keptNow('device', REMEMBERS) !== 'no'
export const rememberAgain = () => keepNow('device', REMEMBERS, 'yes')
export function useRemembers() {
  const [kept, keep] = useKept('device', REMEMBERS)
  return [kept !== 'no', (isOn: boolean) => keep(isOn ? 'yes' : 'no')] as const
}

/** Apps and sites it keeps out of, by the name they know them by. */
export const NEVER_FROM = 'never-from'
const namesIn = (kept: string): string[] => (kept ? kept.split('\n') : [])
export function useNeverFrom() {
  const [kept, keep] = useKept('device', NEVER_FROM)
  const apps = namesIn(kept)
  return {
    apps,
    skip: (app: string) => keep([...new Set([...apps, app])].join('\n')),
    allow: (app: string) => keep(apps.filter((one) => one !== app).join('\n')),
  }
}
export const mayRemember = (apps: readonly (string | undefined)[]) => {
  const never = namesIn(keptNow('device', NEVER_FROM))
  return remembersNow() && isKeeping() && !apps.some((app) => app !== undefined && never.includes(app))
}

export const useLines = () => useStored(keptLines)

/** What they have on that day, and what's open between them, while they're still reading the message. Found here, so nothing is sent for it. */
export function useWorthKnowing(front?: Front): readonly Line[] {
  const [remembers] = useRemembers()
  const of = front ? JSON.stringify(front) : undefined
  const [found, setFound] = useState<{ of: string; lines: Line[] }>()
  useEffect(() => {
    if (!of) return
    let isHere = true
    const look = () =>
      void Promise.all([remembers ? memoryNow() : undefined, plannedOn(daysAhead(JSON.parse(of) as Front, Date.now()))]).then(
        ([memory, planned]) => isHere && setFound({ of, lines: worthKnowing(memory, JSON.parse(of) as Front, Date.now(), planned) }),
        () => {},
      )
    look()
    const stop = onKeptChange(look)
    return () => {
      isHere = false
      stop()
    }
  }, [of, remembers])
  return found && found.of === of ? found.lines : []
}

const LISTENS_EVERY_MS = 900
/** Long enough to read it and to answer, even when they've gone on talking. */
const KNOWN_FOR_MS = 15_000

/** The same while a call goes on: what they have on the day somebody just named, and before the first words what's open with whoever it's with. */
export function useKnownInCall({ step, said, about, from, isWatching }: CallNow): readonly Line[] {
  const [known, setKnown] = useState<readonly Line[]>([])
  const shownAt = useRef(0)
  const lookedFor = useRef<string>(undefined)
  const isOn = (step === 'on' || step === 'back') && from !== 'example' && !isWatching

  const look = useEffectEvent(async () => {
    const who = about?.who?.join(', ')
    const front = said.length > 0 ? talkInFront(said, TALK_NOW_LETTERS) : who ? { text: who } : undefined
    const now = Date.now()
    if (!front || front.text === lookedFor.current) return
    lookedFor.current = front.text
    const [memory, planned] = await Promise.all([remembersNow() ? memoryNow() : undefined, plannedOn(daysAhead(front, now))])
    const next = worthKnowing(memory, front, now, planned)
    if (next.length === 0 && now - shownAt.current < KNOWN_FOR_MS) return void (lookedFor.current = undefined)
    if (next.length > 0) shownAt.current = now
    setKnown(next)
  })
  useEffect(() => {
    if (!isOn) return
    const listen = () => void look().catch(() => {})
    listen()
    const timer = setInterval(listen, LISTENS_EVERY_MS)
    return () => {
      clearInterval(timer)
      lookedFor.current = undefined
      shownAt.current = 0
      setKnown([])
    }
  }, [isOn])
  return known
}
