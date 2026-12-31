import type { Talk } from '@kakite/core/talk/talk'
import { seatsOf } from '../engine/table.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

export function useTable(talk: Talk) {
  const engine = useEngine()
  const now = useStore(engine.table.table),
    its = now?.talk === talk ? now : { talk, typed: [], order: [] }
  return { seats: seatsOf(its), isNaming: its.from !== undefined }
}
