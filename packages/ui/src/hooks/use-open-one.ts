import { useState } from 'react'

export const focusNow = (box: HTMLElement | null) => box?.focus()

/** One thing open at a time. When it closes, the keyboard is back on the key that opened it. */
export function useOpenOne() {
  const [{ openId, lastId }, set] = useState<{ openId?: string; lastId?: string }>({})
  return {
    openId,
    open: (id: string) => set({ openId: id, lastId: id }),
    close: () => set(({ lastId: id }) => ({ lastId: id })),
    /** What was open is gone, so the keyboard goes here instead. */
    closeTo: (id: string) => set({ lastId: id }),
    /** For the ref of the key that opens it. */
    backTo: (id: string) => (id === lastId ? focusNow : undefined),
  }
}
