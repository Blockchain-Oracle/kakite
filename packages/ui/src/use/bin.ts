// Into the bin with something they wrote, and with one press it's back.
import { asFault } from '@kakite/core/faults'
import { nextOf, type Change } from '@kakite/core/kept/thing'
import { asDeleted } from '../data/making.ts'
import { useNote } from './note.ts'
import { useSave } from './things.ts'

export function useThrowsAway() {
  const save = useSave(),
    tell = useNote()
  return (note: Change) => {
    const gone = asDeleted(note),
      keeps = (change: Change) => void save(change).catch((error) => tell({ words: asFault(error).says }))
    keeps(gone)
    tell({
      words: 'Deleted',
      undo: () => keeps(nextOf(gone, { words: note.words, body: note.body, gone: false })),
    })
  }
}
