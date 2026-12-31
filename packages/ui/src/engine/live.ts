// The open line to our server, which says "there's something new", and trying again until something has worked.
import { AtDoor } from '@kakite/core/link/says'
import { readAs } from '@kakite/core/phone/says'
import { newStore } from '@kakite/core/store'
import { ask } from './ask.ts'
import type { Engine } from './engine.ts'

const FIRST_WAIT_MS = 1_000,
  LONGEST_WAIT_MS = 60_000
/** Longer each time, and never the same for everybody, so a server that comes back isn't hit by all of them at once. */
const waitAfter = (tries: number) => Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** tries) * (0.5 + Math.random() / 2)

export function newLive(engine: Engine) {
  /** How often our server came back. The Mac can reach it again without the internet itself having changed. */
  const cameBack = newStore(0)

  /** Does something again and again until it's done, sooner when the internet or our server comes back. */
  function keepsTrying(work: () => Promise<'done' | 'again'>) {
    let tries = 0,
      isOver = false,
      timer: ReturnType<typeof setTimeout> | undefined
    const go = async () => {
      clearTimeout(timer)
      const began = Date.now(),
        how = await work()
      // It went well for a while: this is a new trouble, not the old one again.
      if (Date.now() - began > LONGEST_WAIT_MS) tries = 0
      if (!isOver && how === 'again') timer = setTimeout(go, waitAfter(tries++))
    }
    const sooner = () => {
      tries = 0
      void go()
    }
    addEventListener('online', sooner)
    const stop = cameBack.hear(sooner)
    void go()
    return () => {
      isOver = true
      clearTimeout(timer)
      removeEventListener('online', sooner)
      stop()
    }
  }

  /** The line for this person. What comes back closes it. */
  function opensLine(person: string) {
    // Signing out can race the request for a pass, so everything here belongs to this account and this line.
    const owner = new AbortController(),
      { signal } = owner
    let isConnecting = false,
      line: WebSocket | undefined
    const stop = keepsTrying(async () => {
      if (isConnecting || line || signal.aborted) return 'done'
      isConnecting = true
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
              if (knock) return engine.link.atDoor.set(knock.door.guests.length ? knock.door : undefined)
              void engine.things.lookAgain()
              void engine.me.askAgain().catch(() => {})
            },
            { signal },
          )
          socket.addEventListener(
            'close',
            () => {
              if (!signal.aborted) engine.link.atDoor.set(undefined)
              closed()
            },
            { once: true },
          )
        })
      } catch {
        /* It's looked at now and then until the line is there again. */
      } finally {
        line = undefined
        isConnecting = false
      }
      return 'again'
    })
    return () => {
      stop()
      owner.abort()
      line?.close()
      engine.link.atDoor.set(undefined)
    }
  }
  return {
    cameBack: () => cameBack.set(cameBack.now() + 1),
    whenBack: cameBack.hear,
    /** They look at a window again. What's old by now is asked once more, as a browser does it for a page of its own. */
    isBackInFront: () => engine.asks.getQueryCache().onFocus(),
    keepsTrying,
    opensLine,
  }
}
