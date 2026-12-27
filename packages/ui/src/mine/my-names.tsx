import { X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { MOST, type Word } from '@app/core/mine/contract'
import { withWord } from '@app/core/mine/words'
import { Button, TextButton } from '../components/button'
import { Group } from '../components/group'
import { useEscape } from '../hooks/use-escape'
import { focusNow, useOpenOne } from '../hooks/use-open-one'
import { AddKey, FIELD, type PartProps } from './part'

const NEW = 'new'
/** Three hundred names are twelve screens of a phone. The rest is one press away. */
const FIRST = 30
const same = (one: string, other: string) => one.trim().toLocaleLowerCase('en') === other.trim().toLocaleLowerCase('en')

/** Names in a running line, as they'd stand in a sentence. The open place comes first, then the newest. Press a name to change it. */
export function MyNames({ mine, words, onChange, onRemove }: PartProps) {
  const { names } = words
  const { openId, open, close, closeTo, backTo } = useOpenOne()
  const isFull = mine.words.length >= MOST.words
  const [isAll, setIsAll] = useState(false)
  const newest = mine.words.toReversed()
  const shown = isAll ? newest : newest.slice(0, FIRST)

  return (
    <Group name={names.group} body={names.body}>
      <li className="py-2">
        <ul className="-ml-3 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <li className={isFull ? 'w-full pb-2 pl-3' : openId === NEW ? 'w-full pl-3' : 'py-1 pl-3'}>
            {isFull ? (
              <p className="text-body text-ink-quiet">{names.full}</p>
            ) : openId === NEW ? (
              <NewName
                words={words}
                onClose={close}
                onAdd={(text) => {
                  if (mine.words.some((one) => same(one.text, text))) return false
                  onChange({ words: withWord(mine.words, text) })
                  return true
                }}
              />
            ) : (
              <AddKey ref={backTo(NEW)} onClick={() => open(NEW)}>{names.add}</AddKey>
            )}
          </li>
          {shown.map((word) =>
            openId === word.id ? (
              <li key={word.id} className="w-full pl-3">
                <OpenName
                  word={word}
                  words={words}
                  isTaken={(text) => mine.words.some((one) => one !== word && same(one.text, text))}
                  onClose={close}
                  onSave={(next) => {
                    onChange({ words: mine.words.map((one) => (one.id === word.id ? next : one)) })
                    close()
                  }}
                  onRemove={() => {
                    onRemove(word.text, { words: mine.words.filter((one) => one.id !== word.id) })
                    closeTo(NEW)
                  }}
                />
              </li>
            ) : (
              <li key={word.id} className="max-w-full">
                <button
                  type="button"
                  aria-label={names.change(word.text)}
                  ref={backTo(word.id)} onClick={() => open(word.id)}
                  className="block min-h-12 max-w-full cursor-pointer rounded-card px-3 py-1 text-left text-title font-medium [overflow-wrap:anywhere] transition-colors duration-touch hover:bg-blush"
                >
                  {word.text}
                </button>
              </li>
            ),
          )}
          {shown.length < newest.length && (
            <li className="w-full pl-1">
              <TextButton onClick={() => setIsAll(true)}>{names.all(newest.length)}</TextButton>
            </li>
          )}
        </ul>
      </li>
    </Group>
  )
}

/** Stays open after each one: most people have more than one name to add. */
function NewName({ words: { names, done }, onAdd, onClose }: { words: PartProps['words']; onAdd: (text: string) => boolean; onClose: () => void }) {
  const [text, setText] = useState('')
  const [isKnown, setIsKnown] = useState(false)
  const form = useEscape(onClose)
  const add = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return onClose()
    if (!onAdd(text)) return setIsKnown(true)
    setText('')
  }
  return (
    <form ref={form} onSubmit={add} className="grid gap-2 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <input
          ref={focusNow}
          aria-label={names.add}
          value={text}
          maxLength={MOST.word}
          placeholder={names.empty}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setText(event.target.value)
            setIsKnown(false)
          }}
          className={`${FIELD} !w-auto min-w-56 max-w-full !text-title`}
        />
        <Button look="primary" type="submit">
          {text.trim() ? names.add : done}
        </Button>
      </div>
      <output className="text-body font-medium text-error empty:hidden">{isKnown && names.known}</output>
    </form>
  )
}

type OpenNameProps = { word: Word; words: PartProps['words']; isTaken: (text: string) => boolean; onSave: (word: Word) => void; onRemove: () => void; onClose: () => void }

function OpenName({ word, words: { names, done, remove }, isTaken, onSave, onRemove, onClose }: OpenNameProps) {
  const [text, setText] = useState(word.text)
  const [misread, setMisread] = useState(word.misread)
  const [isKnown, setIsKnown] = useState(false)
  const form = useEscape(onClose)
  const save = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return onRemove()
    if (isTaken(text)) return setIsKnown(true)
    onSave({ ...word, text: text.trim(), misread })
  }
  return (
    <form ref={form} onSubmit={save} className="my-1 grid gap-4 rounded-card bg-blush p-4 sm:p-5">
      <input
        ref={focusNow}
        aria-label={names.label}
        value={text}
        maxLength={MOST.word}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          setText(event.target.value)
          setIsKnown(false)
        }}
        className={`${FIELD} !w-auto max-w-full justify-self-start !bg-white !text-title`}
      />
      <output className="text-body font-medium text-error empty:hidden">{isKnown && names.known}</output>
      {misread.length > 0 && (
        <div className="text-body">
          <p className="text-ink-quiet">{names.misread}</p>
          <ul className="flex flex-wrap gap-x-4">
            {misread.map((wrong) => (
              <li key={wrong} className="flex min-w-0 items-center">
                <s className="min-w-0 text-reading decoration-stroke decoration-2 [overflow-wrap:anywhere]">{wrong}</s>
                <button type="button" aria-label={names.forget(wrong)} title={names.forget(wrong)} onClick={() => setMisread(misread.filter((one) => one !== wrong))} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-studio">
                  <X aria-hidden className="size-4.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" type="submit">
          {done}
        </Button>
        <TextButton onClick={onRemove}>{remove}</TextButton>
      </div>
    </form>
  )
}
