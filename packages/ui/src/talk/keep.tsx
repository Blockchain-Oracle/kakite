// It's over. They see the words before they say what becomes of them, and while they do, nobody listens.
import { asFault } from '@kakite/core/faults'
import { namedIn, nameIn, YOU } from '@kakite/core/talk/kept'
import { useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'
import { keepIt, putAfter, takesOut, throwAway, type After } from '../data/kept-talks.ts'
import { namesNow } from '../data/things.ts'
import { useNote } from '../frame/note.tsx'
import { Button } from '../parts/button.tsx'
import { typeHere } from '../parts/focus.ts'
import { Field } from '../parts/field.tsx'
import { Setting } from '../parts/switch.tsx'
import { Window } from '../parts/window.tsx'
import { Word, type OneOf } from '../parts/word.tsx'

type Next = 'ask' | 'always' | 'never'
const NEXT_TIME: readonly OneOf<Next>[] = [
  { id: 'ask', says: 'Ask me' },
  { id: 'always', says: 'Always keep' },
  { id: 'never', says: 'Never keep' },
]
const NOBODY = '',
  ANOTHER = '+'

export function KeepWords({ after }: { after: After }) {
  const client = useQueryClient(),
    note = useNote(),
    list = useRef<HTMLDivElement>(null),
    [next, setNext] = useState<Next>('ask'),
    { its, talk } = after,
    wrong = (why: unknown) => note({ words: asFault(why).says })
  // What was said last is what they remember, so that's what they see.
  useLayoutEffect(() => list.current?.scrollTo({ top: list.current.scrollHeight }), [])
  const keeps = () =>
    void keepIt(client, after, next === 'always' ? wrong : undefined).then((unsafe) =>
      note(
        unsafe
          ? { words: unsafe.says }
          : {
              words: 'It’s in your Library.',
              undo: () => void takesOut(client, talk).then(() => note({ words: 'It’s out of your Library again.' })),
            },
      ),
    )
  const drops = () => throwAway(client, after, next === 'never' ? wrong : undefined)
  return (
    // Nothing else closes it. What becomes of the words is theirs to say, and Escape doesn't say it.
    <Window title="Keep the words?" open close={() => {}}>
      <div className="keep-words" ref={list}>
        {its.lines.map((one) => (
          <p key={one.id}>
            <b>{one.who === YOU ? 'You' : nameIn(its, one.who)}</b>
            <q dir="auto">{one.words}</q>
          </p>
        ))}
      </div>
      <WhoWasIt after={after} />
      <Setting name="Next time">
        <Word name="Next time" is={next} of={NEXT_TIME} pick={setNext} />
      </Setting>
      <div className="end">
        <Button onClick={keeps}>Keep them</Button>
        <Button look="plain" onClick={drops}>
          Don’t keep
        </Button>
      </div>
    </Window>
  )
}

/** Only when it was one person, and nobody has said who. */
function WhoWasIt({ after: { its, talk } }: { after: After }) {
  const client = useQueryClient(),
    [isTyping, setIsTyping] = useState(false),
    [name, setName] = useState(''),
    [only, second] = its.people
  // Named here, it stays open to be changed.
  const [wasOpen] = useState(!only?.name)
  if (!only || second || !wasOpen) return null
  const is = (to: string) =>
    void putAfter(client, talk, (now) =>
      to.trim() ? namedIn(now, only.id, to) : { ...now, people: now.people.map(({ id }) => ({ id })) },
    )
  if (isTyping)
    return (
      <Field
        name="Who was it?"
        value={name}
        change={(to) => {
          setName(to)
          is(to)
        }}
        placeholder="Their name"
        autoComplete="off"
        autoCapitalize="words"
        ref={typeHere}
      />
    )
  return (
    <Setting name="Who was it?">
      <Word
        name="Who was it?"
        is={only.name ?? NOBODY}
        of={[
          { id: NOBODY, says: 'I don’t say' },
          ...namesNow(client).map((one) => ({ id: one, says: one })),
          { id: ANOTHER, says: 'Another name' },
        ]}
        pick={(to) => (to === ANOTHER ? setIsTyping(true) : is(to))}
      />
    </Setting>
  )
}
