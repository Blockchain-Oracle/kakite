// It's over. They see the words before they say what becomes of them, and while they do, nobody listens.
import { Dialog } from '@base-ui/react/dialog'
import { asFault } from '@kakite/core/faults'
import { namedIn, nameIn, YOU } from '@kakite/core/talk/kept'
import { useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'
import { keepIt, putAfter, takesOut, throwAway, type After } from '../data/kept-talks.ts'
import { namesNow } from '../data/things.ts'
import { useNote } from '../frame/note.tsx'
import { Button } from '../parts/button.tsx'
import { typeHere } from '../parts/focus.ts'
import { PickOne, type OneOf } from '../parts/pick-one.tsx'

const NEXT_TIME = [
  ['ask', 'Ask me'],
  ['always', 'Always keep'],
  ['never', 'Never keep'],
] as const satisfies readonly OneOf[]
type Next = (typeof NEXT_TIME)[number][0]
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
    <Dialog.Root open onOpenChange={(_, { cancel }) => cancel()}>
      <Dialog.Portal>
        <Dialog.Viewport className="talk-veil">
          <Dialog.Popup className="talk-window">
            <Dialog.Title>Keep the words?</Dialog.Title>
            <div className="keep-words" ref={list}>
              {its.lines.map((one) => (
                <p key={one.id}>
                  <b>{one.who === YOU ? 'You' : nameIn(its, one.who)}</b>
                  <q dir="auto">{one.words}</q>
                </p>
              ))}
            </div>
            <WhoWasIt after={after} />
            <div className="talk-window-end">
              <Button onClick={keeps}>Keep them</Button>
              <Button look="plain" onClick={drops}>
                Don’t keep
              </Button>
              <PickOne label="Next time" value={next} of={NEXT_TIME} pick={(to) => setNext(to as Next)} />
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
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
      <label className="pick-one">
        Who was it?
        <input
          aria-label="Their name"
          autoComplete="off"
          autoCapitalize="words"
          ref={typeHere}
          value={name}
          onChange={(typed) => {
            setName(typed.target.value)
            is(typed.target.value)
          }}
        />
      </label>
    )
  return (
    <PickOne
      label="Who was it?"
      value={only.name ?? NOBODY}
      of={[[NOBODY, 'I don’t say'], ...namesNow(client).map((one): OneOf => [one, one]), [ANOTHER, 'Another name']]}
      pick={(to) => (to === ANOTHER ? setIsTyping(true) : is(to))}
    />
  )
}
