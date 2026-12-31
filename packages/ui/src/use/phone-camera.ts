import { asFault } from '@kakite/core/faults'
import { PHONE_CAMERA } from '@kakite/core/signing/camera'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useInFront } from './in-front.ts'
import { never } from '../engine/phone-camera.ts'
import { useCamera } from './camera.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** Nothing at all, while nobody here wants it. */
export const usePhone = () => {
  const engine = useEngine()
  return useStore(engine.phone.found)
}

/** The camera to look through at this moment. Until your phone is there, another one stands in for it. */
export function useCameraNow() {
  const { id } = useCamera(),
    phone = usePhone()
  return id === PHONE_CAMERA && phone?.state !== 'ready' ? undefined : id
}
export function useNewSquare() {
  const { phone } = useEngine(),
    [id] = useState(() => crypto.randomUUID()),
    { data, error, isFetching, refetch } = useQuery(phone.square(id)),
    room = data?.room
  useEffect(() => {
    phone.onTheSquare.set(room)
    return () => phone.onTheSquare.set(undefined)
  }, [phone, room])
  return { room, why: error && !isFetching ? asFault(error) : undefined, again: () => void refetch() }
}

/** Open while the phone is your camera, or the square is shown, and this page is in front of you. */
export function useKeepPhone() {
  const engine = useEngine(),
    { id, phone } = useCamera(),
    isInFront = useInFront(),
    shown = useStore(engine.phone.onTheSquare),
    room = isInFront ? (shown ?? (id === PHONE_CAMERA ? phone?.room : undefined)) : undefined
  useEffect(() => {
    if (!room) return
    const stop = engine.phone.wants(room)
    window.addEventListener('focus', engine.phone.comesBack)
    return () => {
      window.removeEventListener('focus', engine.phone.comesBack)
      stop()
    }
  }, [engine, room])
}
/** The secret of your computer, once this phone has seen its square. */
export function useMyComputer() {
  const engine = useEngine()
  useEffect(() => engine.phone.takeSquare(), [engine])
  return useStore(engine.phone.computer)
}
/** Not known until the page runs. A computer can stand in for a phone too, when it opens what the square says. */
export function useIsPhone() {
  const engine = useEngine()
  return useSyncExternalStore(never, engine.phone.isPhone, () => undefined)
}
