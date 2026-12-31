// When Kakite may come up by itself. An open camera is never in the way of it: their picture stays, and the question stands beside it.
import { useState } from 'react'
import type { Now } from './now.ts'

export type Room = {
  /** Something new may come up: nothing else hangs there, and their hands are down. */ opens: boolean
  /** What's there already may stay, also while their hands are up. That can be the answer. */ stays: boolean
}

export function roomFor({
  now,
  isSigning,
  isTaken,
}: {
  now: Now
  /** Their hands are up, or what they signed is still being read. */ isSigning: boolean
  /** Something is on its own at the top or on the screen: what they selected, a drawing, Undo for the last words. */
  isTaken: boolean
}): Room {
  const stays = now.is === 'away' || (now.is === 'signing' && !now.under)
  return { stays, opens: stays && !isSigning && !isTaken }
}

/** Once it stands there, it only goes when it's over or something they asked for needs the place. */
export function useStands(wants: boolean, room: Room) {
  const [is, set] = useState(false),
    next = wants && (is ? room.stays : room.opens)
  if (next !== is) set(next)
  return next
}
