// What belongs to something in front, and doesn't stand in it: whoever waits under who's in front, and the buttons in the row to sign on. The place says where they go. Where it has nowhere for them, they stand in the thing itself.
import { createContext, use } from 'react'

export type Slots = {
  /** Under it. */ rows: HTMLElement | null
  /** At the beginning of its last row: what they'd press instead of signing it. */ starts: HTMLElement | null
  /** At the end of its last row. */ ends: HTMLElement | null
}
export const NO_SLOTS: Slots = { rows: null, starts: null, ends: null }
export const SlotsContext = createContext(NO_SLOTS)
export const useSlots = () => use(SlotsContext)
