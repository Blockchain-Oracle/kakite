// What you say often when you're out. One press: it stands there big, and says it. No internet and no microphone needed.
import { useQueryClient } from '@tanstack/react-query'
import { Hand, Pencil, Plus, Trash2, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { sayBig, usePhrases, type Phrase } from '../data/phrases.ts'
import { PageHead } from '../frame/page-head.tsx'
import { useShape } from '../frame/shape-context.ts'
import { Own } from '../frame/signer.tsx'
import { PhraseFields } from '../frame/talk-asks.tsx'
import { Button } from '../parts/button.tsx'
import { Loading } from '../parts/empty.tsx'
import { Window } from '../parts/window.tsx'
import { Ways } from './link-talk.tsx'

type Open = { one?: Phrase | undefined; /** What they signed for a new one. */ words: string }
export function Phrases() {
  const client = useQueryClient(),
    { all, loading, fault, add, change, remove } = usePhrases(),
    { sign } = useShape()
  const [isOpen, setIsOpen] = useState(false),
    [{ one, words }, setOpen] = useState<Open>({ words: '' }),
    [times, setTimes] = useState(0)
  const show = (what: Open) => {
    setOpen(what)
    setTimes((before) => before + 1)
    setIsOpen(true)
  }
  return (
    <>
      <PageHead place="talk" name="Talk">
        <Ways now="phrases" />
      </PageHead>
      {loading ? (
        <Loading />
      ) : (
        <>
          <ul className="list phrases">
            {all.map((phrase) => (
              <li className="item bare" key={phrase.id}>
                <button type="button" className="wide" onClick={() => sayBig(client, phrase)}>
                  <Volume2 size={22} aria-hidden />
                  <span>
                    <b>{phrase.words}</b>
                  </span>
                </button>
                <button
                  type="button"
                  className="away"
                  aria-label={`Change “${phrase.words}”`}
                  title="Change it"
                  onClick={() => show({ one: phrase, words: phrase.words })}
                >
                  <Pencil size={20} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <p className="tip">
            {fault ? (
              <Own>{fault.says}</Own>
            ) : (
              'Press one, and it stands here big and says it. It works without internet too.'
            )}
          </p>
          <p className="gap foot">
            <Button
              look="plain"
              onClick={() => sign({ says: 'Sign what you say often', got: (signed) => show({ words: signed }) })}
            >
              <Hand size={20} aria-hidden />
              Sign a new one
            </Button>
            <Button look="plain" onClick={() => show({ words: '' })}>
              <Plus size={20} aria-hidden />
              Type one
            </Button>
          </p>
        </>
      )}
      <Window title={one ? 'Change it' : 'A phrase you say often'} open={isOpen} close={() => setIsOpen(false)}>
        <PhraseFields
          key={times}
          words={words}
          put={(its) => {
            if (one) change(one, its)
            else add(its)
            setIsOpen(false)
          }}
        >
          {one && (
            <Button
              look="round"
              aria-label="Delete it"
              onClick={() => {
                remove(one)
                setIsOpen(false)
              }}
            >
              <Trash2 size={20} aria-hidden />
            </Button>
          )}
        </PhraseFields>
      </Window>
    </>
  )
}
