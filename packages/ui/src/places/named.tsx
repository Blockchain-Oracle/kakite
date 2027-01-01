// What stands behind a name you sign: a text that's written out whole, or a way of writing.
import { asChange, type Of } from '@kakite/core/kept/kept'
import { bareName, MOST_NAME, MOST_WORDS, newThing, nextOf, type Change } from '@kakite/core/kept/thing'
import { MOST_HOW } from '@kakite/core/ways'
import { ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Own } from '../moments/sign-it.tsx'
import { Button } from '../parts/button.tsx'
import { Empty, Loading } from '../parts/empty.tsx'
import { Field } from '../parts/field.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { notYet, useNote } from '../use/note.ts'
import { useKind, useSave } from '../use/things.ts'

type Named = 'text' | 'voice' | 'trick'
type Says = {
  none: string
  how: string
  add: string
  title: string
  name: string
  nameLike: string
  words: string
  wordsLike: string
  most: number
}
const SAYS: Record<Named, Says> = {
  text: {
    none: 'Nothing saved yet.',
    how: 'Sign your address, and then “save that as my address”.',
    add: 'Save a text',
    title: 'Save a text',
    name: 'What you’ll sign',
    nameLike: 'My address',
    words: 'What I write',
    wordsLike: '',
    most: MOST_WORDS,
  },
  voice: {
    none: '',
    how: 'Sign its name, like “make it sound like me at work”.',
    add: 'Add a way',
    title: 'Your own way',
    name: 'What you’ll sign',
    nameLike: 'Me at work',
    words: 'How I write then',
    wordsLike: 'Short and polite. Always end with “Thanks, Kemi”.',
    most: MOST_HOW,
  },
  trick: {
    none: 'You haven’t taught me anything yet.',
    how: 'Sign “When I sign good morning, tell me the weather and my day.”',
    add: 'Teach me something',
    title: 'Teach me something',
    name: 'What you’ll sign',
    nameLike: 'Good morning',
    words: 'What I do then',
    wordsLike: 'Tell me the weather, my day, and who’s waiting for an answer.',
    most: MOST_HOW,
  },
}

export const SavedTexts = () => <NamedThings kind="text" />
export const Tricks = () => <NamedThings kind="trick" />

export function NamedThings({ kind }: { kind: Named }) {
  const { things, loading, fault } = useKind(kind),
    says = SAYS[kind]
  const save = useSave(),
    note = useNote()
  /** Which one is open, or a new one. It stays while its window closes. */
  const [open, setOpen] = useState(false),
    [one, setOne] = useState<Of<Named>>(),
    [times, setTimes] = useState(0)
  const show = (which?: Of<Named>) => {
    setOne(which)
    setTimes(times + 1)
    setOpen(true)
  }
  const keep = (change: Change) => save(change).catch((error) => note(notYet(error)))
  const put = (name: string, words: string) => {
    void keep(one ? nextOf(asChange(one), { words, body: { name } }) : newThing(kind, words, { name }))
    setOpen(false)
  }
  const remove = (gone: Of<Named>) => {
    const change = nextOf(asChange(gone), { gone: true })
    void keep(change)
    setOpen(false)
    note({ words: `“${gone.body.name}” is gone`, undo: () => void keep(nextOf(change, { gone: false })) })
  }
  if (loading) return kind === 'voice' ? null : <Loading />
  const add = (
    <Button look={things.length || kind === 'voice' ? 'plain' : 'main'} onClick={() => show()}>
      <Plus size={19} aria-hidden />
      {says.add}
    </Button>
  )
  return (
    <>
      {!things.length && says.none && (
        <Empty title={fault ? <Own>{fault.says}</Own> : says.none}>{!fault && says.how}</Empty>
      )}
      <ul className="list">
        {things
          .toSorted((a, b) => a.body.name.localeCompare(b.body.name))
          .map((thing) => (
            <li key={thing.id}>
              <button type="button" className="item bare" onClick={() => show(thing)}>
                <span>
                  <b>{thing.body.name}</b>
                  <small className="one-line">{thing.words.split(/\s*\n\s*/).join(', ')}</small>
                </span>
                <ChevronRight size={20} aria-hidden />
              </button>
            </li>
          ))}
      </ul>
      {(things.length > 0 || !says.none) && (
        <p className="tip">
          {kind === 'text'
            ? 'Sign its name, and I write the whole thing.'
            : kind === 'trick'
              ? 'Sign its name, and I do all of it.'
              : says.how}
        </p>
      )}
      <p className="gap foot">{add}</p>
      <Window title={one?.body.name ?? says.title} open={open} close={() => setOpen(false)}>
        <Fields
          key={times}
          one={one}
          says={says}
          taken={(name) => things.some(({ id, body }) => id !== one?.id && bareName(body.name) === bareName(name))}
          put={put}
          remove={remove}
        />
      </Window>
    </>
  )
}

function Fields({
  one,
  says,
  taken,
  put,
  remove,
}: {
  one: Of<Named> | undefined
  says: Says
  taken: (name: string) => boolean
  put: (name: string, words: string) => void
  remove: (one: Of<Named>) => void
}) {
  const [name, setName] = useState(one?.body.name ?? ''),
    [words, setWords] = useState(one?.words ?? ''),
    [wrong, setWrong] = useState<string>()
  const send = (sent: FormEvent) => {
    sent.preventDefault()
    if (taken(name)) return setWrong('You already have one with that name.')
    put(name.trim(), words.trim())
  }
  return (
    <form className="fields" onSubmit={send}>
      <Field
        name={says.name}
        value={name}
        change={(to) => {
          setName(to)
          setWrong(undefined)
        }}
        wrong={wrong}
        placeholder={says.nameLike}
        maxLength={MOST_NAME}
        autoComplete="off"
      />
      <Field
        name={says.words}
        value={words}
        change={setWords}
        placeholder={says.wordsLike}
        maxLength={says.most}
        isLong
        rows={3}
      />
      <div className="end">
        <Button type="submit" disabled={!name.trim() || !words.trim()}>
          Save
        </Button>
        <CloseIt says="Not now" />
        {one && (
          <Button look="round" aria-label={`Delete “${one.body.name}”`} onClick={() => remove(one)}>
            <Trash2 size={20} aria-hidden />
          </Button>
        )}
      </div>
    </form>
  )
}
