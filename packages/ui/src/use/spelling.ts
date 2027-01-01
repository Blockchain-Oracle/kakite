// They put a name right that was read wrong. From then on it's spelled like that.
import { namesChanged } from '@kakite/core/signing/same-words'
import { asChange, isKind } from '@kakite/core/kept/kept'
import { MOST_READ, newThing, nextOf } from '@kakite/core/kept/thing'
import { useNote } from './note.ts'
import { useEngine } from './provider.tsx'
import { useSave } from './things.ts'

/** Only one name that became another one. Everything else they only wrote anew. */
export function useLearnsNames() {
  const engine = useEngine(),
    save = useSave(),
    tell = useNote()
  return async (old: string, fixed: string) => {
    const { lost, added } = namesChanged(old, fixed),
      [read] = lost,
      [name] = added
    if (lost.length !== 1 || added.length !== 1 || !read || !name) return
    const same = (await engine.things.now()).filter(isKind('word')).find((one) => one.words === name)
    const word = same
      ? nextOf(asChange(same), { body: { read: [...new Set([...(same.body.read ?? []), read])].slice(-MOST_READ) } })
      : newThing('word', name, { read: [read] })
    await save(word).catch(() => {})
    tell({
      words: `I’ll spell ${name} like that from now on`,
      undo: () => void save(nextOf(word, same ? { body: same.body } : { gone: true })).catch(() => {}),
    })
  }
}
