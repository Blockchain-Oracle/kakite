// A few buttons that each do something: one at a time, and what went wrong is said at the bottom.
import { asFault } from '@kakite/core/faults'
import { useState } from 'react'
import { useNote } from './note.ts'

export function useActs() {
  const tell = useNote(),
    [busy, setBusy] = useState<string>()
  const act = async (name: string, does: () => Promise<unknown>) => {
    if (busy) return
    setBusy(name)
    try {
      await does()
    } catch (error) {
      tell({ words: asFault(error).says })
    } finally {
      setBusy(undefined)
    }
  }
  return { tell, busy, act }
}
