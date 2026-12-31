// Who said it, in a talk that's kept, and putting it right.
import { KEPT, namedIn, nameIn, saidIn, without, YOU, type KeptLine, type KeptTalk } from '@kakite/core/talk/kept'
import { Hand, Trash2, User } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../parts/button.tsx'
import { Face } from '../parts/face.tsx'
import { typeHere } from '../parts/focus.ts'
import { CloseIt, Window } from '../parts/window.tsx'

/** Changes it, from however it stands by then. With words, those are said, and it can be taken back. */
export type Put = (to: (now: KeptTalk) => KeptTalk, says?: string) => void

export const Whom = ({ talk: { people }, who }: { talk: KeptTalk; who: number | undefined }) => {
  const one = people.find(({ id }) => id === who)
  if (who === YOU)
    return (
      <i className="who-face me" aria-hidden>
        <Hand size={19} />
      </i>
    )
  return one && (one.name || people.length > 1) ? (
    <Face name={one.name || String(one.id)} />
  ) : (
    <i className="who-face none" aria-hidden>
      <User size={19} />
    </i>
  )
}

/** Put right once, it's right in the whole talk. */
export function Whose({ line, talk, put, close }: { line: KeptLine; talk: KeptTalk; put: Put; close: () => void }) {
  const [typed, setTyped] = useState(''),
    { id, who } = line,
    name = nameIn(talk, who),
    one = talk.people.find((person) => person.id === who),
    others = talk.people.filter((person) => person.id !== who),
    its = name === 'They' ? 'they' : name
  const does = (to: (now: KeptTalk) => KeptTalk, says: string) => {
    put(to, says)
    close()
  }
  return (
    <Window title={!one ? 'Who said this?' : name === 'They' ? 'Who is this?' : `Who is ${name}?`} open close={close}>
      {one && (
        <form
          className="field who-type"
          onSubmit={(sent) => {
            sent.preventDefault()
            const to = typed.trim()
            if (to) does((now) => namedIn(now, one.id, to), `${to}, in the whole talk`)
          }}
        >
          <input
            aria-label="Their name"
            placeholder="Their name"
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={KEPT.mostName}
            value={typed}
            ref={typeHere}
            onChange={(now) => setTyped(now.target.value)}
          />
          <Button type="submit" disabled={!typed.trim()}>
            Save
          </Button>
        </form>
      )}
      <p className="who-words" dir="auto">
        “{line.words}”
      </p>
      <div className="who-list">
        {others.map((person) => (
          <button
            key={person.id}
            type="button"
            className="item bare"
            onClick={() => does((now) => saidIn(now, id, person.id), 'Put right')}
          >
            <Whom talk={talk} who={person.id} />
            <span>
              <b>{nameIn(talk, person.id)} said this one</b>
            </span>
          </button>
        ))}
        <button type="button" className="item bare" onClick={() => does((now) => saidIn(now, id, YOU), 'Put right')}>
          <Whom talk={talk} who={YOU} />
          <span>
            <b>I said this one</b>
          </span>
        </button>
        {one && (
          <button type="button" className="item bare" onClick={() => does((now) => without(now, one.id), 'Taken out')}>
            <i className="who-face none" aria-hidden>
              <Trash2 size={18} />
            </i>
            <span>
              <b>Take out what {its} said</b>
              <small>All of it, in this talk.</small>
            </span>
          </button>
        )}
      </div>
      <div className="end">
        <CloseIt says="Leave it" />
      </div>
    </Window>
  )
}
