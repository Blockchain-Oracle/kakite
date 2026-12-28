// Your phone as this computer's camera: what each of the two remembers, and the way the computer keeps open to it.
import { findPhone, type PhoneNow } from '@kakite/core/phone/computer'
import { isRoom, newRoom, type ComputerWay, type PhoneWay } from '@kakite/core/phone/says'
import { PHONE_CAMERA } from '@kakite/core/signing/camera'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { thisDevice } from '../parts/device-name.ts'
import { ask } from './ask.ts'
import { shared, useInFront } from './shared.ts'
import { myself, useCamera } from './signing.ts'

const ADDRESS = '/api/phone'

/* ---------- on the computer ---------- */

const found = shared<PhoneNow | undefined>(undefined)
/** Nothing at all, while nobody here wants it. */
export const usePhone = found.useNow

/** The camera to look through at this moment. Until your phone is there, another one stands in for it. */
export function useCameraNow() {
  const { id } = useCamera(), phone = usePhone()
  return id === PHONE_CAMERA && phone?.state !== 'ready' ? undefined : id
}

const onTheSquare = shared<string | undefined>(undefined)
/** A new secret each time the square is shown. It's only kept once a phone came, so looking at this page can't break the phone you have. */
export function useNewSquare() {
  const [room] = useState(newRoom)
  useEffect(() => { onTheSquare.set(room); return () => onTheSquare.set(undefined) }, [room])
  return room
}

/** Open while the phone is your camera, or the square is shown, and this page is in front of you. */
export function useKeepPhone() {
  const client = useQueryClient(), { id, phone } = useCamera(), isInFront = useInFront(), shown = onTheSquare.useNow()
  const room = isInFront ? (shown ?? (id === PHONE_CAMERA ? phone?.room : undefined)) : undefined
  useEffect(() => {
    if (!room) return
    found.set({ state: 'looking' })
    const way = findPhone({ room, computer: thisDevice(), way: async () => ask<ComputerWay>(ADDRESS, { method: 'POST', as: await myself(client) }), changed: found.set })
    return () => { way.close(); found.set(undefined) }
  }, [client, room])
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
  try { const kept = localStorage.getItem(NAME); return isRoom(kept) ? kept : undefined } catch { return undefined }
}
/** The square opens this page with the secret at the end of its address. It's kept here, and taken out of the address. */
function takeSquare() {
  const room = location.hash.slice(1)
  if (!isRoom(room)) return
  here = room
  cameFromSquare = true
  try { localStorage.setItem(NAME, room) } catch { /* it holds until the page closes */ }
  history.replaceState(history.state, '', location.pathname)
  computer.set(computer.now() + 1)
}
/** The secret of your computer, once this phone has seen its square. */
export function useMyComputer() {
  computer.useNow()
  useEffect(takeSquare, [])
  return useSyncExternalStore(never, myComputer, () => undefined)
}

const never = () => () => {}
const isPhone = () => cameFromSquare || isRoom(location.hash.slice(1)) || matchMedia('(pointer: coarse) and (hover: none)').matches
/** Not known until the page runs. A computer can stand in for a phone too, when it opens what the square says. */
export const useIsPhone = () => useSyncExternalStore(never, isPhone, () => undefined)
