// Names and words that have to be spelled this way. Fixing one in your words puts it here too.
import { asChange, type Of } from '@kakite/core/kept/kept'
import { MOST_NAME, newThing, nextOf, type Change } from '@kakite/core/kept/thing'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useShape } from '../frame/shape-context.ts'
import { Own } from '../moments/sign-it.tsx'
import { Button } from '../parts/button.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { notYet, useNote } from '../use/note.ts'
import { useKind, useSave } from '../use/things.ts'

/** Several at once are fine: "Siobhán, Kemi, Riverside". */
const apart = (typed: string) =>
  typed
    .split(/[,;\n]/)
    .map((one) =>
      one
        .trim()
        .replace(/[.!?]+$/, '')
        .slice(0, MOST_NAME),
    )
    .filter(Boolean)

const isNew = (one: string, others: string[]) =>
  !others.some((other) => other.toLocaleLowerCase() === one.toLocaleLowerCase())

export function Names() {
  const { things, loading, fault } = useKind('word')
  const save = useSave(),
    note = useNote(),
    { sign } = useShape()
  const [typed, setTyped] = useState('')
  const keep = (change: Change) => save(change).catch((error) => note(notYet(error)))
  const add = (from: string) => {
    const all = apart(from)
    const fresh = all.filter((one, at) => isNew(one, [...things.map(({ words }) => words), ...all.slice(0, at)]))
    for (const name of fresh) void keep(newThing('word', name, {}))
    if (all[0] && !fresh.length) note({ words: `I know ${all[0]} already` })
    setTyped('')
  }
  const remove = (one: Of<'word'>) => {
    const gone = nextOf(asChange(one), { gone: true })
    void keep(gone)
    note({ words: `${one.words} is gone`, undo: () => void keep(nextOf(gone, { gone: false })) })
  }
  if (loading) return <Loading />
  return (
    <>
      <form
        className="add"
        onSubmit={(sent) => {
          sent.preventDefault()
          add(typed)
        }}
      >
        <label className="field">
          <span className="sr">A name or a word</span>
          <input
            value={typed}
            placeholder="A name or a word"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={(now) => setTyped(now.target.value)}
          />
        </label>
        {typed.trim() ? (
          <Button type="submit">Add</Button>
        ) : (
          <Button look="plain" onClick={() => sign({ says: 'Spell it with your hand', got: add })}>
            Spell it
          </Button>
        )}
      </form>
      {!things.length && (
        <Empty title={fault ? <Own>{fault.says}</Own> : 'Which names should I get right?'}>
          {!fault && 'People, places, where you work. When you fix one in your words, I learn it too.'}
        </Empty>
      )}
      <ul className="list">
        {things
          .toSorted((a, b) => a.words.localeCompare(b.words))
          .map((one) => (
            <li className="item bare" key={one.id}>
              <span>
                <b>{one.words}</b>
                {one.body.read && <small>I used to read {one.body.read.map((read) => `“${read}”`).join(', ')}</small>}
              </span>
              <button type="button" className="away" aria-label={`Forget ${one.words}`} onClick={() => remove(one)}>
                <Trash2 size={20} aria-hidden />
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}
