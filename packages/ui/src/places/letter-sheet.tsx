import { MOST_NAME, MOST_WORDS, newThing } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { Hand } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { whileHere } from '../data/me.ts'
import { thingsNow, useSave } from '../data/things.ts'
import { useDesk, useDeskDraft, type Letter } from '../frame/desk.tsx'
import { notYet, useNote } from '../frame/note.tsx'
import { USUAL, useShape, type SignFor } from '../frame/shape-context.ts'
import { useWhere } from '../parts/which-window.tsx'

const who = 'Who is it for?'

// A reusable letter is literal text. Never feed its contents to the Home
// command handler. Only a deliberate save creates a new, unsent note.
export function LetterSheet({ letter }: { letter: Letter }) {
  const { go } = useWhere()
  const { editLetter } = useDeskDraft()
  const { sign, ask } = useShape()
  const { active } = useDesk()
  const client = useQueryClient(),
    save = useSave(),
    tell = useNote()
  const name = useRef<HTMLInputElement>(null),
    body = useRef<HTMLTextAreaElement>(null)
  const busy = active || letter.saving
  const { words, to } = letter
  const valid = to.trim() && to.length <= MOST_NAME && words.trim() && words.length <= MOST_WORDS

  useEffect(() => {
    name.current?.focus()
  }, [])
  const [writing, chooseBody] = useState(false)
  const recipient = useMemo<SignFor>(
    () => ({
      field: name,
      says: who,
      typeInstead: () => name.current?.focus(),
      got: (said) => {
        if (name.current && !letter.saving) editLetter({ words, to: said.trim().replace(/[.!?]+$/, '') })
      },
    }),
    [words, letter.saving, editLetter],
  )
  const content = useMemo<SignFor>(
    () => ({
      field: body,
      says: 'Sign more words',
      typeInstead: () => body.current?.focus(),
      got: (said) => {
        const field = body.current
        if (!field || letter.saving) return
        const start = words.slice(0, field.selectionStart),
          end = words.slice(field.selectionEnd)
        const insert = (start && !/\s$/.test(start) ? ' ' : '') + said.trim() + (end && !/^\s/.test(end) ? ' ' : '')
        editLetter({ to, words: start + insert + end })
        const caret = start.length + insert.length
        requestAnimationFrame(() => {
          if (field.isConnected) {
            field.focus()
            field.setSelectionRange(caret, caret)
          }
        })
      },
    }),
    [words, to, letter.saving, editLetter],
  )
  useEffect(() => {
    ask({ literal: true, says: writing ? 'Sign more words' : who, search: writing ? content : recipient })
    return () => ask(USUAL)
  }, [ask, writing, content, recipient])

  const keep = async () => {
    if (!valid || busy) return
    const here = whileHere(),
      field = name.current
    const copy = newThing('note', words, { to: to.trim() })
    editLetter({ ...letter, saving: true })
    try {
      await save(copy)
    } catch (error) {
      if (!here()) return
      tell(notYet(error))
      // Saving can report an offline failure after it queued the copy.
      // Only offer to retry if neither the queue nor the server has it.
      const saved = await thingsNow(client).catch(() => [])
      if (!saved.some((one) => one.id === copy.id)) {
        editLetter(letter)
        return
      }
    }
    if (!here()) return
    editLetter()
    if (field?.isConnected) go('/home/' + copy.id)
  }

  return (
    <section className="writing-sheet letter-sheet" aria-label="New letter">
      <div className="letter-recipient">
        <input
          ref={name}
          onFocus={() => chooseBody(false)}
          value={to}
          aria-label={who}
          placeholder={who}
          autoComplete="off"
          dir="auto"
          maxLength={MOST_NAME}
          readOnly={busy}
          onChange={(e) => editLetter({ words, to: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) body.current?.focus()
          }}
        />
        <button
          type="button"
          aria-label="Sign a name"
          disabled={busy}
          onClick={() => {
            chooseBody(false)
            sign(recipient)
          }}
        >
          <Hand size={20} aria-hidden />
        </button>
      </div>
      <textarea
        className="sheet-input"
        ref={body}
        onFocus={() => chooseBody(true)}
        value={words}
        dir="auto"
        aria-label="Letter"
        maxLength={MOST_WORDS}
        readOnly={busy}
        onChange={(event) => editLetter({ to, words: event.target.value })}
      />
      {to.length > MOST_NAME && <p role="alert">Use a shorter name.</p>}
      {words.length > MOST_WORDS && <p role="alert">This letter is too long to keep. Shorten it first.</p>}
      <div className="sheet-actions">
        <button type="button" className="primary" disabled={!valid || busy} onClick={() => void keep()}>
          Keep draft
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            chooseBody(true)
            sign(content)
          }}
        >
          <Hand size={20} aria-hidden />
          Sign
        </button>
        <button type="button" disabled={busy} onClick={() => editLetter()}>
          Cancel
        </button>
      </div>
    </section>
  )
}
