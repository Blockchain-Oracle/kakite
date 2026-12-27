import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { localTime } from '@app/core/doing/api'
import type { LettersNow } from '@app/core/mac/contract'
import type { Line } from '@app/core/memory/contract'
import { duePromises } from '@app/core/memory/find'
import { sortLetters } from '@app/core/waiting/api'
import type { Planned, WaitingLetter } from '@app/core/waiting/contract'
import { stillToday } from '@app/core/waiting/planned'
import { useDevice } from '../frame/device'
import { useKept } from './use-kept'
import { useLines, useRemembers } from './use-memory'
import { useHour, useToday } from './use-today'

/** Who wrote, as it was last seen. Only short lines, only for that day, and never a message itself. */
export const LETTERS_SEEN = 'waiting'
type Seen = { day: string; at: number; letters: WaitingLetter[] }
const seenIn = (kept: string): Seen | undefined => {
  try {
    return kept ? (JSON.parse(kept) as Seen) : undefined
  } catch {
    return undefined
  }
}

export type NoLetters = Exclude<LettersNow['how'], 'read' | 'off'> | 'sorting'
export type LettersView = { letters?: readonly WaitingLetter[]; at?: number; isLooking: boolean; trouble?: NoLetters; look: (isAsked: boolean) => Promise<void> }

/** The messages from people that aren't answered, in every window at once. */
export function useLetters(): LettersView | undefined {
  const { base, apps } = useDevice()
  const [kept, keep] = useKept('device', LETTERS_SEEN)
  const today = useToday()
  const [isLooking, setIsLooking] = useState(false)
  const [trouble, setTrouble] = useState<NoLetters>()
  const isOn = apps?.isOn.mail ?? false
  // Switched off, nothing of it stays.
  useEffect(() => {
    if (!isOn && kept) keep('')
  }, [isOn, kept, keep])
  if (!apps || !isOn) return undefined

  const seen = seenIn(kept)
  const now = seen?.day === today ? seen : undefined
  const look = async (isAsked: boolean) => {
    setIsLooking(true)
    setTrouble(undefined)
    try {
      const { how, letters } = await apps.letters(isAsked)
      if (how === 'read') keep(JSON.stringify({ day: today, at: Date.now(), letters: await sortLetters({ letters, base }) } satisfies Seen))
      else if (how !== 'off') setTrouble(how)
    } catch {
      setTrouble('sorting')
    } finally {
      setIsLooking(false)
    }
  }
  return { letters: now?.letters, at: now?.at, isLooking, trouble, look }
}

/** What's still to come today, looked up again as the hours go by. */
function usePlannedToday(): readonly Planned[] | undefined {
  const { apps } = useDevice()
  const [today, hour] = [useToday(), useHour()]
  const [all, setAll] = useState<{ day: string; /** When it was looked up. What's over by then isn't in it. */ hour: number; planned: readonly Planned[] }>()
  const planned = apps?.isOn.calendar ? apps.planned : undefined
  useEffect(() => {
    if (!planned || !today) return
    let isHere = true
    const look = () =>
      void planned({ from: today, to: today }).then(
        (found) => isHere && setAll({ day: today, hour, planned: stillToday(found ?? [], localTime()) }),
        () => isHere && setAll({ day: today, hour, planned: [] }),
      )
    look()
    addEventListener('focus', look)
    return () => {
      isHere = false
      removeEventListener('focus', look)
    }
  }, [planned, today, hour])
  return planned ? (all?.day === today ? all.planned : undefined) : []
}

const SHOWN = 'due-shown'
/** Nobody wants to be told at six in the morning. */
const FROM_HOUR = 9
const MOST_DUE = 3
/** They see the last one being crossed out before it goes. */
const LINGERS_MS = 1_100

export type Morning = { letters?: LettersView; planned: readonly Planned[]; promises: readonly Line[] }
const needsThem = ({ letters, planned, promises }: Morning) => promises.length > 0 || planned.length > 0 || (letters?.letters ?? []).some(({ wants }) => wants !== null)

/** Whoever waits for them, what's on, and what they said they'd do. The page shows it whenever there is something. */
export function useWaitingNow(): Morning | undefined {
  const lines = useLines()
  const [remembers] = useRemembers()
  const [today, letters, planned] = [useToday(), useLetters(), usePlannedToday()]
  const [open, setOpen] = useState<readonly Line[]>([])
  const due = remembers ? duePromises(lines ?? [], today) : []
  // As they were when it opened, so nothing moves while they tick one off.
  if (due.length > 0 && open.length === 0) setOpen(due.slice(0, MOST_DUE))
  if (!lines || !planned) return undefined
  return { letters, planned, promises: remembers ? open : [] }
}

/** The same once a day, over whatever they're doing: when they open their computer, from nine. Only if something needs them. */
export function useMorning() {
  const now = useWaitingNow()
  const [shown, setShown] = useKept('device', SHOWN)
  const [today, hour] = [useToday(), useHour()]
  const [open, setOpen] = useState<Morning>()
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set())
  const isTime = shown !== today && hour >= FROM_HOUR
  const letters = now?.letters
  const isUnseen = letters !== undefined && letters.letters === undefined && !letters.trouble
  const looked = useRef('')

  // Mail takes seconds, so it's asked behind their back, and again an hour later if it wasn't open.
  const look = useEffectEvent(() => void letters?.look(false))
  useEffect(() => {
    const thisHour = `${today} ${hour}`
    if (!isTime || !letters || letters.letters || letters.isLooking || looked.current === thisHour) return
    looked.current = thisHour
    look()
  }, [isTime, letters, today, hour])

  // It comes up whole, so nothing grows under the pointer.
  if (isTime && now && !open && !isUnseen && !letters?.isLooking && needsThem(now)) setOpen(now)
  const close = () => {
    setShown(today)
    setOpen(undefined)
  }
  const dealtWith = () => void setTimeout(close, LINGERS_MS)
  return {
    morning: isTime ? open : undefined,
    close,
    answered,
    hasAnswered: (letter: string) => setAnswered(new Set([...answered, letter])),
    /** Every promise is ticked or moved. With somebody still waiting, it stays. */
    dealtWith: () => (open?.letters?.letters ?? []).every(({ id, wants }) => wants === null || answered.has(id)) && dealtWith(),
  }
}
