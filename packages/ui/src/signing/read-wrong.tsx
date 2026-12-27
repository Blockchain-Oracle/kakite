'use client'

import { Check } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import type { MineWords } from '@app/core/i18n/mine'
import type { MisreadReport, Segment } from '@app/core/signing/contract'
import { Button, TextButton } from '../components/button'
import { useEscape } from '../hooks/use-escape'
import { FIELD } from '../mine/part'

type ReadWrongProps = { segments: readonly Segment[]; words: MineWords; onSend: (pieces: MisreadReport['pieces']) => Promise<unknown>; onClose: () => void }

/** What was read, and what they really signed, piece by piece as the reader had it. Nothing goes until they press. */
export function ReadWrong({ segments, words: { wrong, cancel, done }, onSend, onClose }: ReadWrongProps) {
  const [meant, setMeant] = useState<Record<string, string>>({})
  const [step, setStep] = useState<'open' | 'sending' | 'sent' | 'failed'>('open')
  const form = useEscape(onClose)
  const changed = segments.flatMap(({ id, text }) => {
    const now = meant[id]?.trim()
    return now && now !== text.trim() ? [{ id, meant: now }] : []
  })

  if (step === 'sent')
    return (
      <div className="mt-6 flex flex-wrap items-center gap-x-3 text-body">
        <Check aria-hidden strokeWidth={3} className="size-4.5 text-accent" />
        <output className="font-semibold">{wrong.sent}</output>
        <TextButton onClick={onClose}>{done}</TextButton>
      </div>
    )
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (changed.length === 0 || step === 'sending') return
    setStep('sending')
    onSend(changed).then(
      () => setStep('sent'),
      () => setStep('failed'),
    )
  }
  return (
    <form ref={form} onSubmit={send} className="mt-6 grid gap-4 rounded-card bg-blush p-4 text-body sm:p-5">
      <h2 className="text-reading font-semibold">{wrong.title}</h2>
      {segments.map(({ id, text }, i) => (
        <div key={id} className="grid gap-2">
          <p>
            <span className="block text-ink-quiet">{wrong.read}</span>
            <span lang="en">{text}</span>
          </p>
          <label className="grid gap-1 font-medium">
            {wrong.meant}
            <textarea
              ref={i === 0 ? startThere : undefined}
              lang="en"
              rows={1}
              value={meant[id] ?? text}
              onChange={(event) => {
                setMeant({ ...meant, [id]: event.target.value })
                setStep('open')
              }}
              className={`${FIELD} !bg-white`}
            />
          </label>
        </div>
      ))}
      <p className="text-ink-quiet">{wrong.body}</p>
      {step === 'failed' && (
        <p role="alert" className="font-medium text-error">
          {wrong.failed}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button look="primary" type="submit" disabled={changed.length === 0 || step === 'sending'}>
          {step === 'sending' ? wrong.sending : wrong.send}
        </Button>
        <TextButton onClick={onClose}>{cancel}</TextButton>
      </div>
    </form>
  )
}

const startThere = (box: HTMLTextAreaElement | null) => box?.focus()
