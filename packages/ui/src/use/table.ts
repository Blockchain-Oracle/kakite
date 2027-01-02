import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { noTable, seatsOf } from '../engine/table.ts'
import { useEngine } from './provider.tsx'
import { useStore } from './store.ts'

/** `now`: what there is of the talk in this moment. Somebody new may just have said something. */
export function useTable(talk: Talk, now: TalkNow) {
  const engine = useEngine(),
    table = useStore(engine.table.table),
    its = table?.talk === talk ? table : noTable(talk)
  return { seats: seatsOf(its, now), isNaming: its.from !== undefined }
}
