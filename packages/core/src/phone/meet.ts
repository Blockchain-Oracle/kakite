// How a phone and a computer find each other: both open our live line with the same secret. Once the picture goes straight from one to the other, this only matters when one of them comes back.
import { HUNG_UP, PHONE_PATH, readAs, Said, type Joins } from './says.ts'

const FIRST_WAIT_MS = 1_000,
  LONGEST_WAIT_MS = 30_000

type Options = {
  open: () => Promise<{ address: string; joins: Joins }>
  heard: (said: Exclude<Said, { here: boolean }>) => void
  /** Whether the other one is there. Nothing at all, while our own line is down. */
  here: (other: boolean | undefined) => void
  /** Another window of ours, or another phone, took this place. */
  taken: () => void
}

export function meet({ open, heard, here, taken }: Options) {
  let over = false,
    tries = 0,
    line: WebSocket | undefined,
    again: ReturnType<typeof setTimeout> | undefined
  const later = () => {
    again = setTimeout(call, Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** tries++) * (0.5 + Math.random() / 2))
  }
  async function call() {
    clearTimeout(again)
    const way = await open().catch(() => undefined)
    if (over) return
    if (!way) return later()
    const mine = (line = new WebSocket(`${way.address}${PHONE_PATH}`))
    mine.addEventListener('open', () => mine.send(JSON.stringify(way.joins)))
    mine.addEventListener('message', ({ data }) => {
      const said = readAs(Said, data)
      if (over || !said) return
      tries = 0
      if ('here' in said) here(said.here)
      else heard(said)
    })
    mine.addEventListener('close', ({ code }) => {
      if (over) return
      here(undefined)
      if (code === HUNG_UP.anotherCame) taken()
      else later()
    })
  }
  const sooner = () => {
    if (line && line.readyState <= WebSocket.OPEN) return
    tries = 0
    void call()
  }
  window.addEventListener('online', sooner)
  void call()
  return {
    say(what: Said) {
      if (line?.readyState === WebSocket.OPEN) line.send(JSON.stringify(what))
    },
    close() {
      over = true
      clearTimeout(again)
      window.removeEventListener('online', sooner)
      line?.close()
    },
  }
}
