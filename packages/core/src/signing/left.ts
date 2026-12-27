// Seconds of signing this person has left today, as our server last said.
type Listener = () => void

let seconds: number | undefined
const listeners = new Set<Listener>()

export const leftToday = {
  get: () => seconds,
  set: (left: number) => {
    seconds = left
    for (const tell of listeners) tell()
  },
  subscribe: (listener: Listener) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}
