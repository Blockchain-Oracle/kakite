// Keeps this device up to date: an open line that says "there's something new", and sending what's waiting as soon as it can go.
import { AtDoor } from '@kakite/core/link/says'
import { readAs } from '@kakite/core/phone/says'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { ask } from './ask.ts'
import { hearTabs } from './device.ts'
import { lookAtWishes } from './wishes.ts'
import { lookAtFilms, readAllKept, useFilms } from './films.ts'
import { atDoor } from './link-talk.ts'
import { askAgain, useMe } from './me.ts'
import { lookAgain, lookAtWaiting, send, stopsForSignIn, useWaiting } from './things.ts'

const FIRST_WAIT_MS = 1_000
const LONGEST_WAIT_MS = 60_000

/** Longer each time, and never the same for everybody, so a server that comes back isn't hit by all of them at once. */
const waitAfter = (tries: number) => Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** tries) * (0.5 + Math.random() / 2)

/** Does something again and again until it's done, sooner when the internet comes back. */
function keepTrying(work: () => Promise<'done' | 'again'>) {
  let tries = 0, stopped = false, timer: ReturnType<typeof setTimeout> | undefined
  const go = async () => {
    clearTimeout(timer)
    const began = Date.now()
    const now = await work()
    // It went well for a while: this is a new trouble, not the old one again.
    if (Date.now() - began > LONGEST_WAIT_MS) tries = 0
    if (!stopped && now === 'again') timer = setTimeout(go, waitAfter(tries++))
  }
  const sooner = () => { tries = 0; void go() }
  window.addEventListener('online', sooner)
  void go()
  return () => { stopped = true; clearTimeout(timer); window.removeEventListener('online', sooner) }
}

export function useKeepUpToDate() {
  const client = useQueryClient()
  const { data: me } = useMe()
  const person = me?.person?.id
  const some = useWaiting().some((one) => !one.stuck)
  const films = useFilms().some((one) => one.words === undefined && !one.stuck)

  useEffect(() => hearTabs((news) => { if (news === 'person') void askAgain(client).catch(() => {}); void lookAtWaiting(client); void lookAtFilms(client); void lookAtWishes(client); void lookAgain(client) }), [client])

  useEffect(() => {
    if (!some) return
    return keepTrying(() => send(client).then(() => 'done' as const, (error) => (stopsForSignIn(error) ? 'done' : 'again')))
    // Again when somebody signs in: that's what it may have been waiting for.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [client, some, person])

  useEffect(() => {
    if (!films) return
    return keepTrying(() => readAllKept(client, person).then(() => 'done' as const, () => 'again'))
  }, [client, films, person])

  useEffect(() => {
    if (!person) return
    let line: WebSocket | undefined
    const stop = keepTrying(async () => {
      if (line && line.readyState <= WebSocket.OPEN) return 'done'
      try {
        const { address, pass } = await ask<{ address: string; pass: string }>('/api/live')
        await new Promise<void>((closed) => {
          line = new WebSocket(address)
          line.addEventListener('open', () => line?.send(pass))
          line.addEventListener('message', ({ data }) => {
            const knock = readAs(AtDoor, data)
            if (knock) return atDoor.set(knock.door.guests.length ? knock.door : undefined)
            void lookAgain(client)
            void askAgain(client).catch(() => {})
          })
          line.addEventListener('close', () => { atDoor.set(undefined); closed() })
        })
      } catch { /* it looks by itself every minute until the line is back */ }
      return 'again'
    })
    return () => { stop(); line?.close() }
  }, [client, person])
}
