// Where a phone and a computer find each other. Both know the same secret, from the square the phone looked at. What one says goes to the other and nowhere else, and nothing is kept.
import { HUNG_UP, Joins, readAs } from '@kakite/core/phone/says'
import type { WebSocket } from 'ws'

type Side = Joins['as']
const OTHER: Record<Side, Side> = { computer: 'phone', phone: 'computer' }
const SAYS_WHO_WITHIN_MS = 5_000
/** Finding each other takes about thirty. */
const MOST_SAID = 2_000

const rooms = new Map<string, Partial<Record<Side, WebSocket>>>()

type Checks = { pass: (pass: string) => boolean; room: (room: string) => boolean }
/** Only rooms we made. A computer shows a pass too, and a phone needs only the secret. */
export function welcomeToRoom(line: WebSocket, isOurs: Checks) {
  const tooLate = setTimeout(() => line.close(HUNG_UP.noPass, 'who are you'), SAYS_WHO_WITHIN_MS)
  line.once('message', (words) => {
    clearTimeout(tooLate)
    const joins = readAs(Joins, words)
    if (!joins || !isOurs.room(joins.room) || (joins.as === 'computer' && !isOurs.pass(joins.pass)))
      return line.close(HUNG_UP.noPass, 'no pass')
    const { as, room: name } = joins,
      room = rooms.get(name) ?? {},
      other = () => room[OTHER[as]]
    rooms.set(name, room)
    // The newest one is the one somebody is holding.
    room[as]?.close(HUNG_UP.anotherCame, 'another one came')
    room[as] = line
    const tellBoth = () => {
      for (const side of ['computer', 'phone'] as const)
        room[side]?.send(JSON.stringify({ here: Boolean(room[OTHER[side]]) }))
    }
    let said = 0
    line.on('message', (more, isBinary) => {
      if (isBinary || ++said > MOST_SAID) return line.close(1008, 'too much')
      other()?.send(String(more))
    })
    line.on('close', () => {
      if (room[as] !== line) return
      delete room[as]
      if (other()) tellBoth()
      else if (rooms.get(name) === room) rooms.delete(name)
    })
    tellBoth()
  })
}
