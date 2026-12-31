// Keeps this device up to date: an open line that says "there's something new", and sending what's waiting as soon as it can go.
import { AtDoor } from '@kakite/core/link/says'
import { readAs } from '@kakite/core/phone/says'
import { useEffect } from 'react'
import { ask } from './ask.ts'
import { refreshReviews } from './letter-reviews.ts'
import { hearTabs } from './device.ts'
import { lookAtWishes } from './wishes.ts'
import { lookAtFilms, readAllKept, useFilms } from './films.ts'
import { atDoor } from './link-talk.ts'
import { lookAgain, lookAtWaiting, send, stopsForSignIn, useWaiting } from './things.ts'
import { useEngine } from '../use/provider.tsx'
import { useMe } from '../use/me.ts'

const FIRST_WAIT_MS = 1_000
const LONGEST_WAIT_MS = 60_000

/** Longer each time, and never the same for everybody, so a server that comes back isn't hit by all of them at once. */
const waitAfter = (tries: number) => Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** tries) * (0.5 + Math.random() / 2)

// The Mac can regain its server without the network itself changing.
const restored = 'kakite:restored'
export const serverRestored = () => window.dispatchEvent(new Event(restored))

/** Does something again and again until it's done, sooner when the internet comes back. */
function keepTrying(work: () => Promise<'done' | 'again'>) {
  let tries = 0,
    stopped = false,
    timer: ReturnType<typeof setTimeout> | undefined
  const go = async () => {
    clearTimeout(timer)
    const began = Date.now()
    const now = await work()
    // It went well for a while: this is a new trouble, not the old one again.
    if (Date.now() - began > LONGEST_WAIT_MS) tries = 0
    if (!stopped && now === 'again') timer = setTimeout(go, waitAfter(tries++))
  }
  const sooner = () => {
    tries = 0
    void go()
  }
  window.addEventListener('online', sooner)
  window.addEventListener(restored, sooner)
  void go()
  return () => {
    stopped = true
    clearTimeout(timer)
    window.removeEventListener('online', sooner)
    window.removeEventListener(restored, sooner)
  }
}

export function useKeepUpToDate() {
  const engine = useEngine()
  const { data: me } = useMe()
  const person = me?.person?.id
  const some = useWaiting().some((one) => !one.stuck)
  const films = useFilms().some((one) => one.words === undefined && !one.stuck)

  useEffect(() => {
    const refresh = () => {
      void engine.me
        .askAgain()
        .then(() => lookAgain(engine))
        .catch(() => {})
    }
    window.addEventListener(restored, refresh)
    return () => window.removeEventListener(restored, refresh)
  }, [engine])
  useEffect(
    () =>
      hearTabs((news) => {
        if (news === 'reviews') {
          void refreshReviews(engine)
          return
        }
        if (news === 'person') void engine.me.askAgain().catch(() => {})
        void lookAtWaiting(engine)
        void lookAtFilms(engine)
        void lookAtWishes(engine)
        void lookAgain(engine)
      }),
    [engine],
  )

  useEffect(() => {
    if (!some) return
    return keepTrying(() =>
      send(engine).then(
        () => 'done' as const,
        (error) => (stopsForSignIn(error) ? 'done' : 'again'),
      ),
    )
    // Again when somebody signs in: that's what it may have been waiting for.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [engine, some, person])

  useEffect(() => {
    if (!films) return
    return keepTrying(() =>
      readAllKept(engine, person).then(
        () => 'done' as const,
        () => 'again',
      ),
    )
  }, [engine, films, person])

  useEffect(() => {
    if (!person) return
    // Signing out can race the request for a pass. Bind every callback
    // to this account and this socket, even across a sleep or network change.
    const owner = new AbortController()
    const { signal } = owner
    let connecting = false
    let line: WebSocket | undefined
    const stop = keepTrying(async () => {
      if (connecting || line || signal.aborted) return 'done'
      connecting = true
      try {
        const { address, pass } = await ask<{ address: string; pass: string }>('/api/live', {
          gone: signal,
          as: person,
        })
        if (signal.aborted) return 'done'
        await new Promise<void>((closed) => {
          const socket = new WebSocket(address)
          line = socket
          socket.addEventListener('open', () => socket.send(pass), { signal })
          socket.addEventListener(
            'message',
            ({ data }) => {
              const knock = readAs(AtDoor, data)
              if (knock) return atDoor.set(knock.door.guests.length ? knock.door : undefined)
              void lookAgain(engine)
              void engine.me.askAgain().catch(() => {})
            },
            { signal },
          )
          socket.addEventListener(
            'close',
            () => {
              if (!signal.aborted) atDoor.set(undefined)
              closed()
            },
            { once: true },
          )
        })
      } catch {
        /* Periodic reads continue until the live connection returns. */
      } finally {
        line = undefined
        connecting = false
      }
      return 'again'
    })
    return () => {
      stop()
      owner.abort()
      line?.close()
      atDoor.set(undefined)
    }
  }, [engine, person])
}
