import { type FormEvent, useState } from 'react'
import { MOST, type Shortcut } from '@app/core/mine/contract'
import { isSaidAllDay, isSameSign } from '@app/core/mine/shortcuts'
import { Button, TextButton } from '../components/button'
import { Group } from '../components/group'
import { useEscape } from '../hooks/use-escape'
import { focusNow, useOpenOne } from '../hooks/use-open-one'
import { AddKey, FIELD, type PartProps, Problem } from './part'

const NEW = 'new'

/** "When I sign my address, it writes…": each one is said the way you'd say it. */
export function MyShortcuts({ mine, words, onChange, onRemove }: PartProps) {
  const { shortcuts: said } = words
  const { openId, open, close, closeTo, backTo } = useOpenOne()
  const all = mine.shortcuts

  const form = (shortcut?: Shortcut) => (
    <ShortcutForm
      shortcut={shortcut}
      words={words}
      isTaken={(sign) => all.some((one) => one !== shortcut && isSameSign(one.sign, sign))}
      onClose={close}
      onSave={(next) => {
        onChange({ shortcuts: shortcut ? all.map((one) => (one.id === next.id ? next : one)) : [...all, next] })
        close()
      }}
      onRemove={
        shortcut &&
        (() => {
          onRemove(shortcut.sign, { shortcuts: all.filter((one) => one.id !== shortcut.id) })
          closeTo(NEW)
        })
      }
    />
  )

  return (
    <Group name={said.group} body={said.body}>
      {all.map((shortcut) => (
        <li key={shortcut.id}>
          {openId === shortcut.id ? (
            form(shortcut)
          ) : (
            <button type="button" aria-label={said.change(shortcut.sign)} ref={backTo(shortcut.id)} onClick={() => open(shortcut.id)} className="-mx-3 block w-[calc(100%+1.5rem)] cursor-pointer rounded-card px-3 py-3 text-left transition-colors duration-touch hover:bg-blush">
              <span lang="en" className="block text-card font-medium [overflow-wrap:anywhere]">
                {shortcut.sign}
              </span>
              <span className="mt-0.5 line-clamp-2 text-body whitespace-pre-line text-ink-quiet [overflow-wrap:anywhere]">{shortcut.writes}</span>
            </button>
          )}
        </li>
      ))}
      <li className="py-3">
        {openId === NEW ? form() : all.length < MOST.shortcuts && <AddKey ref={backTo(NEW)} onClick={() => open(NEW)}>{said.add}</AddKey>}
      </li>
    </Group>
  )
}

type ShortcutFormProps = { shortcut?: Shortcut; words: PartProps['words']; isTaken: (sign: string) => boolean; onSave: (shortcut: Shortcut) => void; onRemove?: () => void; onClose: () => void }

function ShortcutForm({ shortcut, words: { shortcuts: said, save, cancel, remove }, isTaken, onSave, onRemove, onClose }: ShortcutFormProps) {
  const [sign, setSign] = useState(shortcut?.sign ?? '')
  const [writes, setWrites] = useState(shortcut?.writes ?? '')
  const isReady = Boolean(sign.trim() && writes.trim()) && !isTaken(sign)
  const form = useEscape(onClose)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isReady) onSave({ id: shortcut?.id ?? crypto.randomUUID(), sign: sign.trim(), writes: writes.trim() })
  }
  return (
    <form ref={form} onSubmit={submit} className="my-1 grid gap-4 rounded-card bg-blush p-4 sm:p-5">
      <label className="grid gap-1 text-body font-medium">
        {said.sign}
        <input
          ref={focusNow}
          lang="en"
          value={sign}
          maxLength={MOST.sign}
          placeholder={said.signEmpty}
          autoComplete="off"
          onChange={(event) => setSign(event.target.value)}
          className={`${FIELD} !bg-white !text-card`}
        />
      </label>
      {isTaken(sign) ? <Problem>{said.taken}</Problem> : isSaidAllDay(sign) && sign.trim() && <output className="text-body font-medium text-accent">{said.often}</output>}
      <label className="grid gap-1 text-body font-medium">
        {said.writes}
        <textarea value={writes} maxLength={MOST.writes} placeholder={said.writesEmpty} onChange={(event) => setWrites(event.target.value)} className={`${FIELD} max-h-72 min-h-24 !bg-white !text-body`} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" type="submit" disabled={!isReady}>
          {save}
        </Button>
        <TextButton onClick={onClose}>{cancel}</TextButton>
        {onRemove && (
          <TextButton onClick={onRemove} className="ml-auto">
            {remove}
          </TextButton>
        )}
      </div>
    </form>
  )
}
