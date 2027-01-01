// The row right above whose turn it is: your turn, what you missed, and what you say often. One press, and they hear it.
import type { Starter } from '@kakite/core/kept/phrase'
import type { Talk, TalkNow } from '@kakite/core/talk/talk'
import { MOST_PHRASE } from '@kakite/core/kept/thing'
import { Hand, Plus } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '../parts/button.tsx'
import { Field } from '../parts/field.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { usePhrases } from '../use/phrases.ts'

export function TalkAsks({
  talk,
  now,
  said,
}: {
  talk: Talk
  now: TalkNow
  /** One of them can be more than words. */ said?: (starter: Starter) => void
}) {
  const { all, add } = usePhrases(),
    [isOpen, setIsOpen] = useState(false),
    [times, setTimes] = useState(0)
  return (
    <div className="talk-asks" role="group" aria-label="Quick to say">
      {now.people.length > 1 && (
        <>
          <Button look="plain" onClick={talk.myTurn}>
            <Hand size={20} aria-hidden />
            Get my turn
          </Button>
          <Button look="plain" onClick={talk.missed}>
            What did I miss?
          </Button>
        </>
      )}
      {all.map(({ id, words, starter }) => (
        <Button
          key={id}
          look="plain"
          title={words}
          onClick={() => {
            talk.phrase(words)
            if (starter) said?.(starter)
          }}
        >
          <span>{words}</span>
        </Button>
      ))}
      <Button
        look="round"
        aria-label="Add a phrase"
        title="Add a phrase"
        onClick={() => {
          setTimes(times + 1)
          setIsOpen(true)
        }}
      >
        <Plus size={20} aria-hidden />
      </Button>
      <Window title="A phrase you say often" open={isOpen} close={() => setIsOpen(false)}>
        <PhraseFields
          key={times}
          words=""
          put={(words) => {
            add(words)
            setIsOpen(false)
          }}
        />
      </Window>
    </div>
  )
}

export function PhraseFields({
  words: before,
  put,
  children,
}: {
  words: string
  put: (words: string) => void
  children?: ReactNode
}) {
  const [words, setWords] = useState(before)
  const send = (sent: FormEvent) => {
    sent.preventDefault()
    put(words.trim())
  }
  return (
    <form className="fields" onSubmit={send}>
      <Field
        name="What you say"
        isNameShown={false}
        value={words}
        change={setWords}
        placeholder="A flat white, please."
        maxLength={MOST_PHRASE}
        isLong
        rows={3}
      />
      <div className="end">
        <Button type="submit" disabled={!words.trim()}>
          Save
        </Button>
        <CloseIt says="Not now" />
        {children}
      </div>
    </form>
  )
}
