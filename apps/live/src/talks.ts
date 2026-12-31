// Talks by link. Somebody who signs made the link, and whoever has it can knock. What's said goes from one to the other and nowhere else: nothing is written down here, and nothing of it is looked at.
// A guest only ever reaches whoever signs, until they're let in. That somebody is in is decided here, never by the guest's own page.
import { ComesIn, HUNG_UP, Passed, ToRoom, type AtDoor, type Guest, type RoomSays } from '@kakite/core/link/says'
import { ROOM } from '@kakite/core/link/numbers'
import { readAs } from '@kakite/core/phone/says'
import type { WebSocket } from 'ws'

const SAYS_WHO_WITHIN_MS = 5_000
const TOO_MUCH = 1008,
  SOMETHING_BROKE = 1011
const ALIVE = JSON.stringify({ alive: true } satisfies ToRoom)

type Sits = Guest & { address: string; line?: WebSocket | undefined; asked: number; goneAt?: number | undefined }
type Room = {
  code: string
  owner: string
  host?: WebSocket | undefined
  /** Its page. */ visit?: string
  guests: Map<string, Sits>
  /** Let in, and with which name. It's also what the page of whoever signs still knows after this line was started again. */ has: Map<
    string,
    string
  >
  /** Who doesn't want their words kept, or does again, and if whoever signs has heard it. */ wishes: Map<
    string,
    { forget: boolean; isKnown: boolean }
  >
  /** New people, by address. */ knocks: Map<string, { many: number; since: number }>
  emptySince?: number | undefined
}
type Needs = {
  /** Whose pass it is. */
  person: (pass: string) => string | undefined
  /** Whose link it is, and if it's over. Nothing: there's no such link. */
  behind: (code: string) => Promise<{ owner: string; isOver: boolean } | undefined>
  /** The same for somebody nobody knows. `wait`: too many wrong ones came from there. */
  find: (code: string, address: string) => Promise<{ owner: string; isOver: boolean } | 'wait' | undefined>
  guessedWrong: (address: string) => Promise<unknown>
  idOf: (code: string, secret: string) => string
  /** To every page of Kakite somebody has open. How many that were. */
  tell: (person: string, words: AtDoor) => number
}

const send = (line: WebSocket | undefined, words: RoomSays) => {
  if (!line || line.readyState !== line.OPEN) return
  if (line.bufferedAmount > ROOM.mostWaiting) return line.terminate()
  line.send(JSON.stringify(words))
}
const shown = ({ id, name, isHere, stands, isThere, visit }: Sits): Guest => ({
  id,
  name,
  isHere,
  stands,
  isThere,
  visit,
})
/** Counts what one line says, and hangs up on one that says far too much. */
const counting = (line: WebSocket, as: 'host' | 'guest') => {
  let from = Date.now(),
    said = 0,
    letters = 0
  return (words: string) => {
    const now = Date.now()
    if (now - from > ROOM.perMs) {
      from = now
      said = 0
      letters = 0
    }
    said += 1
    letters += words.length
    if (said <= ROOM.mostSaid[as] && letters <= ROOM.mostLetters[as]) return true
    line.close(TOO_MUCH, 'too much')
    return false
  }
}

/** When each line last said anything. */
const saidAt = new WeakMap<WebSocket, number>()
const hears = (line: WebSocket, as: 'host' | 'guest', heard: (raw: string) => void) => {
  const isFine = counting(line, as)
  saidAt.set(line, Date.now())
  line.on('message', (more, isBinary) => {
    if (isBinary) return line.close(TOO_MUCH, 'only words')
    const raw = String(more)
    saidAt.set(line, Date.now())
    if (!isFine(raw)) return
    if (raw === ALIVE) send(line, { alive: true })
    else heard(raw)
  })
}

export function makeTalks({ person, behind, find, guessedWrong, idOf, tell }: Needs) {
  const rooms = new Map<string, Room>()
  const those = (room: Room, stands: Guest['stands']) =>
    [...room.guests.values()].filter((one) => one.stands === stands)
  const waiting = (room: Room) => ({
    door: { code: room.code, guests: those(room, 'door').map(({ id, name }) => ({ id, name })) },
  })

  /** Everybody hears how it stands now. */
  const tellAll = (room: Room) => {
    // On every page of theirs, but only while the talk itself is open nowhere: there it's seen anyway.
    const told = tell(room.owner, room.host ? { door: { code: room.code, guests: [] } } : waiting(room))
    send(room.host, {
      guests: [...room.guests.values()].map(shown),
      wishes: [...room.wishes].map(([id, { forget }]) => ({ id, forget })),
    })
    const inside = those(room, 'in')
    for (const one of room.guests.values()) {
      const others = one.stands === 'in' ? inside.filter(({ id }) => id !== one.id).map(shown) : [],
        wish = room.wishes.get(one.id)
      send(one.line, {
        you: {
          id: one.id,
          stands: one.stands,
          isHere: one.isHere,
          host: room.host ? (room.visit ?? null) : null,
          isTold: Boolean(room.host) || told > 0,
          mayAskAgain: one.asked < ROOM.asksAgain,
          ...(wish?.isKnown && { forget: wish.forget }),
          others,
        },
      })
    }
  }
  const isFull = (room: Room) => those(room, 'in').filter((one) => one.isThere).length >= ROOM.most

  function hostComes(line: WebSocket, room: Room, { has, visit }: Extract<ComesIn, { as: 'host' }>) {
    // The newest one is the one they're looking at.
    room.host?.close(HUNG_UP.anotherCame, 'another one came')
    room.host = line
    // Another page of theirs hasn't heard it.
    if (room.visit !== visit) for (const wish of room.wishes.values()) wish.isKnown = false
    room.visit = visit
    for (const { id, name } of has) {
      const one = room.guests.get(id)
      if (one?.stands === 'no') continue
      room.has.set(id, name)
      if (one?.name === name) one.stands = 'in'
    }
    hears(line, 'host', (raw) => {
      const passed = readAs(Passed, raw)
      if (passed) {
        const { to, says } = passed
        if (to === 'host') return
        for (const one of to === 'all' ? those(room, 'in') : [room.guests.get(to)])
          if (one?.stands === 'in') send(one.line, { from: 'host', says })
        return
      }
      const asks = readAs(ToRoom, raw)
      if (!asks) return line.close(TOO_MUCH, 'what was that')
      // They may have changed their mind again meanwhile.
      if ('knows' in asks) {
        const wish = room.wishes.get(asks.knows)
        if (wish?.forget === asks.forget && !wish.isKnown) {
          wish.isKnown = true
          tellAll(room)
        }
        return
      }
      const one =
        'let' in asks ? room.guests.get(asks.let) : 'who' in asks && asks.who ? room.guests.get(asks.who) : undefined
      if (!one) return
      if ('isHere' in asks) one.isHere = asks.isHere
      if ('let' in asks) {
        if (asks.to === 'in' && one.stands !== 'in' && isFull(room)) return tellAll(room)
        one.stands = asks.to
        if (asks.to === 'in') room.has.set(one.id, one.name)
        else room.has.delete(one.id)
      }
      tellAll(room)
    })
    line.on('close', () => {
      if (room.host !== line) return
      room.host = undefined
      rest(room)
      tellAll(room)
    })
    tellAll(room)
  }

  function guestComes(
    line: WebSocket,
    room: Room,
    { secret, visit, name, isHere }: Extract<ComesIn, { as: 'guest' }>,
    address: string,
  ) {
    const id = idOf(room.code, secret),
      was = room.guests.get(id)
    if (!was && !((room.has.has(id) || mayKnock(room, address)) && makeSpace(room)))
      return line.close(HUNG_UP.full, 'full')
    const one: Sits = was ?? {
      id,
      name,
      isHere,
      visit,
      stands: room.has.has(id) ? 'in' : 'door',
      isThere: true,
      asked: 0,
      address,
    }
    // The yes was for that name. As somebody else they knock again.
    if (one.stands === 'in' && room.has.get(id) !== name) {
      one.stands = 'door'
      room.has.delete(id)
    }
    one.line?.close(HUNG_UP.anotherCame, 'another one came')
    Object.assign(one, { line, name, isHere, visit, address, isThere: true, goneAt: undefined })
    room.guests.set(id, one)
    hears(line, 'guest', (raw) => {
      const passed = readAs(Passed, raw)
      if (passed) {
        const { to, says } = passed
        if (one.stands !== 'in' || to === 'all') return
        const other = to === 'host' ? room.host : room.guests.get(to)
        if (other && 'stands' in other) {
          if (other.stands === 'in') send(other.line, { from: id, says })
        } else send(other, { from: id, says })
        return
      }
      const asks = readAs(ToRoom, raw)
      if (!asks || 'let' in asks || 'alive' in asks || 'knows' in asks) return line.close(TOO_MUCH, 'what was that')
      // A "not now" isn't gone because they went out and came in again.
      if ('leaves' in asks) {
        if (one.stands !== 'no') room.guests.delete(id)
        room.has.delete(id)
        line.close(1000, 'bye')
        rest(room)
        return tellAll(room)
      }
      if ('forget' in asks) {
        // Said again after a break, it's still the same.
        if (room.wishes.get(id)?.forget !== asks.forget) room.wishes.set(id, { forget: asks.forget, isKnown: false })
        if (room.wishes.size > ROOM.mostWishes) room.wishes.delete(room.wishes.keys().next().value!)
      } else if ('isHere' in asks) one.isHere = asks.isHere
      else if (one.stands !== 'no' || one.asked >= ROOM.asksAgain) return
      else {
        one.stands = 'door'
        one.asked += 1
      }
      tellAll(room)
    })
    line.on('close', () => {
      if (one.line !== line) return
      Object.assign(one, { line: undefined, isThere: false, goneAt: Date.now() })
      rest(room)
      tellAll(room)
    })
    tellAll(room)
  }

  /** One address can't fill the door, and can't knock again and again under other names. */
  const mayKnock = (room: Room, address: string) => {
    if (
      [...room.guests.values()].filter((one) => one.address === address && one.isThere && one.stands !== 'in').length >=
      ROOM.mostFromOne
    )
      return false
    const was = room.knocks.get(address),
      its = was && Date.now() - was.since < ROOM.forgetsMs ? was : { many: 0, since: Date.now() }
    its.many += 1
    room.knocks.set(address, its)
    return its.many <= ROOM.mostKnocks
  }
  /** For one more. Whoever was refused is forgotten first, then whoever was in and has been away the longest. They have to knock again. */
  const makeSpace = (room: Room) => {
    if (those(room, 'door').length >= ROOM.mostAtDoor) return false
    if (room.guests.size < ROOM.knows) return true
    const away = [...room.guests.values()]
        .filter((one) => !one.isThere)
        .toSorted((a, b) => (a.goneAt ?? 0) - (b.goneAt ?? 0)),
      goes = away.find((one) => one.stands === 'no') ?? those(room, 'no')[0] ?? away[0]
    if (!goes) return false
    room.guests.delete(goes.id)
    room.has.delete(goes.id)
    goes.line?.close(HUNG_UP.full, 'no room')
    return true
  }
  const isEmpty = (room: Room) => !room.host && [...room.guests.values()].every((one) => !one.isThere)
  const rest = (room: Room) => {
    room.emptySince = isEmpty(room) ? Date.now() : undefined
  }
  const close = (room: Room, why: number, says: string) => {
    if (rooms.get(room.code) === room) rooms.delete(room.code)
    tell(room.owner, { door: { code: room.code, guests: [] } })
    for (const line of [room.host, ...[...room.guests.values()].map((one) => one.line)]) line?.close(why, says)
    room.host = undefined
    room.guests.clear()
  }

  return {
    welcome(line: WebSocket, address: string) {
      const tooLate = setTimeout(() => line.close(HUNG_UP.noPass, 'who are you'), SAYS_WHO_WITHIN_MS)
      line.once('message', async (words) => {
        clearTimeout(tooLate)
        const comes = readAs(ComesIn, words)
        if (!comes) return line.close(HUNG_UP.noPass, 'who are you')
        try {
          const owner = comes.as === 'host' ? person(comes.pass) : undefined
          if (comes.as === 'host' && !owner) return line.close(HUNG_UP.noPass, 'who are you')
          const link = comes.as === 'host' ? await behind(comes.code) : await find(comes.code, address)
          if (link === 'wait') return line.close(HUNG_UP.full, 'too many tries')
          // Somebody else's sounds the same as none at all, and counts as a guess.
          if (owner && link?.owner !== owner) {
            await guessedWrong(address)
            return line.close(HUNG_UP.over, 'over')
          }
          if (!link || link.isOver) return line.close(HUNG_UP.over, 'over')
          // It hung up while we were looking.
          if (line.readyState !== line.OPEN) return
          const there = rooms.get(comes.code)
          // A guest who made the link may have signed in since.
          if (there) there.owner = link.owner
          const room: Room = there ?? {
            code: comes.code,
            owner: link.owner,
            guests: new Map(),
            has: new Map(),
            wishes: new Map(),
            knocks: new Map(),
          }
          rooms.set(room.code, room)
          room.emptySince = undefined
          if (comes.as === 'host') hostComes(line, room, comes)
          else guestComes(line, room, comes, address)
        } catch (error) {
          console.error('couldn’t open a talk', error instanceof Error ? error.name : 'unknown')
          line.close(SOMETHING_BROKE, 'broke')
        }
      })
    },
    /** Whoever made the link has signed in since, or two accounts of theirs became one. Whoever is at the door is told to all of their pages. */
    belongsTo(code: string, owner: string) {
      const room = rooms.get(code)
      if (!room || room.owner === owner) return
      room.owner = owner
      tellAll(room)
    },
    /** Its link was ended, or its owner is gone. */
    over(code: string) {
      const room = rooms.get(code)
      if (room) close(room, HUNG_UP.over, 'over')
    },
    /** Another page of theirs was opened. */
    cameHome(owner: string) {
      for (const room of rooms.values())
        if (room.owner === owner && !room.host && those(room, 'door').length) tellAll(room)
    },
    /** Those who went away from the door, and rooms with nobody in them. */
    look(now = Date.now()) {
      for (const room of rooms.values()) {
        for (const line of [room.host, ...[...room.guests.values()].map((one) => one.line)])
          if (line && now - (saidAt.get(line) ?? now) > ROOM.deadAfterMs) line.terminate()
        const gone = [...room.guests.values()].filter(
          (one) =>
            one.stands !== 'in' &&
            one.goneAt !== undefined &&
            now - one.goneAt > (one.stands === 'no' ? ROOM.forgetsMs : ROOM.doorForgetsMs),
        )
        for (const one of gone) room.guests.delete(one.id)
        if (gone.length) tellAll(room)
        if (room.emptySince !== undefined && now - room.emptySince > ROOM.forgetsMs)
          close(room, HUNG_UP.over, 'nobody is here')
      }
    },
    /** For looking whether some of them ended while nobody could tell us. */
    codes: () => [...rooms.keys()],
  }
}
