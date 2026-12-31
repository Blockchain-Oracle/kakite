// Your phone as this computer's camera: what each of the two remembers, and the way the computer keeps open to it.
import { asFault } from '@kakite/core/faults'
import { findPhone, type PhoneNow } from '@kakite/core/phone/computer'
import { isRoom, type ComputerWay, type PhoneWay } from '@kakite/core/phone/says'
import { PHONE_CAMERA } from '@kakite/core/signing/camera'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { thisDevice } from '../parts/device-name.ts'
import { ask } from './ask.ts'
import { shared, useInFront } from './shared.ts'
import { useCamera } from '../use/camera.ts'
import { useEngine } from '../use/provider.tsx'

const ADDRESS = '/api/phone'

/* ---------- on the computer ---------- */

const found = shared<PhoneNow | undefined>(undefined)
/** Nothing at all, while nobody here wants it. */
export const usePhone = found.useNow

/** The camera to look through at this moment. Until your phone is there, another one stands in for it. */
export function useCameraNow() {
  const { id } = useCamera(),
    phone = usePhone()
  return id === PHONE_CAMERA && phone?.state !== 'ready' ? undefined : id
}

const onTheSquare = shared<string | undefined>(undefined)
/** A new secret each time the square is shown. It's only kept once a phone came, so looking at this page can't break the phone you have. */
export function useNewSquare() {
  const engine = useEngine(),
    [id] = useState(() => crypto.randomUUID())
  const make = async () =>
    ask<{ room: string }>(`${ADDRESS}/room`, { method: 'POST', as: await engine.signing.myself() })
  const { data, error, isFetching, refetch } = useQuery({
      queryKey: ['square', id],
      queryFn: make,
      staleTime: Infinity,
      gcTime: 0,
    }),
    room = data?.room
  useEffect(() => {
    onTheSquare.set(room)
    return () => onTheSquare.set(undefined)
  }, [room])
  return { room, why: error && !isFetching ? asFault(error) : undefined, again: () => void refetch() }
}

/** Open while the phone is your camera, or the square is shown, and this page is in front of you. A phone looks at one window at a time, so another one gets it back when you go to it. */
export function useKeepPhone() {
  const engine = useEngine(),
    { id, phone } = useCamera(),
    isInFront = useInFront(),
    shown = onTheSquare.useNow()
  const room = isInFront ? (shown ?? (id === PHONE_CAMERA ? phone?.room : undefined)) : undefined
  useEffect(() => {
    if (!room) return
    const open = () => {
      found.set({ state: 'looking' })
      return findPhone({
        room,
        computer: thisDevice(),
        way: async () => ask<ComputerWay>(ADDRESS, { method: 'POST', as: await engine.signing.myself() }),
        changed: found.set,
      })
    }
    let way = open()
    const mine = () => {
      if (found.now()?.state === 'elsewhere') {
        way.close()
        way = open()
      }
    }
    window.addEventListener('focus', mine)
    return () => {
      window.removeEventListener('focus', mine)
      way.close()
      found.set(undefined)
    }
  }, [engine, room])
}

/* ---------- on the phone ---------- */

export const wayToComputer = () => ask<PhoneWay>(ADDRESS)

const NAME = 'kakite-computer'
let cameFromSquare = false
/** Only for a private window, which keeps nothing. */
let here: string | undefined
const computer = shared(0)

function myComputer() {
  if (here) return here
  try {
    const kept = localStorage.getItem(NAME)
    return isRoom(kept) ? kept : undefined
  } catch {
    return undefined
  }
}
/** The square opens this page with the secret at the end of its address. It's kept here, and taken out of the address. */
function takeSquare() {
  const room = location.hash.slice(1)
  if (!isRoom(room)) return
  here = room
  cameFromSquare = true
  try {
    localStorage.setItem(NAME, room)
  } catch {
    /* it holds until the page closes */
  }
  history.replaceState(history.state, '', location.pathname)
  computer.set(computer.now() + 1)
}
export function forgetComputer() {
  here = undefined
  try {
    localStorage.removeItem(NAME)
  } catch {
    /* nothing was kept */
  }
  computer.set(computer.now() + 1)
}
/** The secret of your computer, once this phone has seen its square. */
export function useMyComputer() {
  computer.useNow()
  useEffect(takeSquare, [])
  return useSyncExternalStore(never, myComputer, () => undefined)
}

const never = () => () => {}
export const isPhone = () =>
  cameFromSquare || isRoom(location.hash.slice(1)) || matchMedia('(pointer: coarse) and (hover: none)').matches
/** Not known until the page runs. A computer can stand in for a phone too, when it opens what the square says. */
export const useIsPhone = () => useSyncExternalStore(never, isPhone, () => undefined)
