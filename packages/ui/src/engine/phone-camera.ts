// Your phone as this computer's camera: what each of the two remembers, and the way the computer keeps open to it.
import { thisDevice } from '@kakite/core/device/name'
import { findPhone, type PhoneNow } from '@kakite/core/phone/computer'
import { isRoom, type ComputerWay, type PhoneWay } from '@kakite/core/phone/says'
import { newStore } from '@kakite/core/store'
import { ask } from './ask.ts'
import type { Engine } from './engine.ts'
import { readLocal, writeLocal } from './local.ts'

const ADDRESS = '/api/phone'

export const wayToComputer = () => ask<PhoneWay>(ADDRESS)

const NAME = 'kakite-computer'

export const never = () => () => {}

export function newPhoneCamera(engine: Engine) {
  /* ---------- on the computer ---------- */

  /** Nothing at all, while nobody here wants it. */
  const found = newStore<PhoneNow | undefined>(undefined),
    onTheSquare = newStore<string | undefined>(undefined)
  let way: { room: string; many: number; close: () => void } | undefined
  function opens(room: string) {
    found.set({ state: 'looking' })
    const { close } = findPhone({
      room,
      computer: thisDevice(),
      way: async () => ask<ComputerWay>(ADDRESS, { method: 'POST', as: await engine.signing.myself() }),
      changed: found.set,
    })
    return { room, close }
  }
  /** The way to your phone is open for as long as something here wants it. Two that want the same one share it. */
  function wants(room: string) {
    if (way?.room !== room) {
      way?.close()
      way = { ...opens(room), many: 0 }
    }
    const mine = way
    mine.many += 1
    return () => {
      mine.many -= 1
      if (mine.many || way !== mine) return
      mine.close()
      way = undefined
      found.set(undefined)
    }
  }
  /** A phone looks at one page at a time. They went to this one, so it comes back here. */
  function comesBack() {
    if (!way || found.now()?.state !== 'elsewhere') return
    way.close()
    way.close = opens(way.room).close
  }
  /** A new secret each time the square is shown. It's only kept once a phone came, so looking at it can't break the phone you have. */
  const square = (id: string) => ({
    queryKey: ['square', id],
    queryFn: async () =>
      ask<{ room: string }>(`${ADDRESS}/room`, { method: 'POST', as: await engine.signing.myself() }),
    staleTime: Infinity,
    gcTime: 0,
  })

  /* ---------- on the phone ---------- */
  let cameFromSquare = false
  /** The secret of your computer. */
  const computer = newStore<string | undefined>(undefined)

  /** The square opens this page with the secret at the end of its address. It's kept here, and taken out of the address. */
  function takeSquare() {
    const room = location.hash.slice(1)
    if (!isRoom(room)) {
      const kept = readLocal(NAME)
      if (!computer.now() && isRoom(kept)) computer.set(kept)
      return
    }
    cameFromSquare = true
    writeLocal(NAME, room)
    history.replaceState(history.state, '', location.pathname)
    computer.set(room)
  }
  function forgetComputer() {
    writeLocal(NAME, '')
    computer.set(undefined)
  }
  const isPhone = () =>
    cameFromSquare || isRoom(location.hash.slice(1)) || matchMedia('(pointer: coarse) and (hover: none)').matches

  return { found, onTheSquare, square, wants, comesBack, computer, takeSquare, forget: forgetComputer, isPhone }
}
