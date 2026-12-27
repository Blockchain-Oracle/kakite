'use client'

import { AppWindow, FolderOpen } from 'lucide-react'
import { useRef, useState, useSyncExternalStore } from 'react'
import { LETTER_FILES } from '@app/core/constants/reading'
import { MESSAGE } from '@app/core/constants/samples'
import type { Language } from '@app/core/i18n'
import type { FrontWords } from '@app/core/i18n/front'
import { readingWords } from '@app/core/i18n/reading'
import type { Failure } from '@app/core/signing/contract'
import { Button, TextButton } from '../components/button'
import { canShowWindow, stillOfWindow } from '../hooks/still-of-window'
import { troubleLine } from '../reading/trouble-line'

const never = () => () => {}

type AddFrontProps = {
  isOpening: boolean
  photo: string
  trouble?: Failure
  language: Language
  words: FrontWords
  onText: (text: string) => void
  onFile: (file: File) => void
  onCancel: () => void
}

/** Shows what they're answering. A paste is enough; nothing else has to be pressed. */
export function AddFront({ isOpening, photo, trouble, language, words, onText, onFile, onCancel }: AddFrontProps) {
  const [typed, setTyped] = useState('')
  const chooser = useRef<HTMLInputElement>(null)
  const hasWindows = useSyncExternalStore(never, canShowWindow, () => false)
  const showWindow = async () => {
    const still = await stillOfWindow()
    if (still) onFile(still)
  }
  return (
    <section aria-labelledby="answering" className="flex animate-arrive flex-col">
      <h2 id="answering" className="text-title font-semibold text-balance">
        {words.title}
      </h2>
      {isOpening ? (
        <div className="mt-5 grid justify-items-start gap-4">
          {photo && <img src={photo} alt="" className="max-h-56 rounded-card shadow-float" />}
          <output className="animate-pulse text-body text-ink-quiet motion-reduce:animate-none">{words.opening}</output>
        </div>
      ) : (
        <>
          <textarea
            aria-label={words.paste}
            placeholder={words.paste}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onPaste={(event) => {
              const [picture] = event.clipboardData.files
              const text = event.clipboardData.getData('text')
              if (!picture && (!text.trim() || typed.trim())) return
              event.preventDefault()
              if (picture) return onFile(picture)
              setTyped(text)
              onText(text)
            }}
            className="mt-5 field-sizing-content max-h-72 min-h-32 w-full resize-none rounded-card bg-reader-pale p-4 text-reading outline-offset-0 placeholder:text-ink-quiet placeholder:opacity-100"
          />
          {trouble && (
            <p role="alert" className="mt-3 text-body font-medium">
              {troubleLine(trouble, language, readingWords(language))}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {typed.trim() ? (
              <Button look="primary" onClick={() => onText(typed)}>
                {words.use}
              </Button>
            ) : (
              <>
                <Button look="quiet" onClick={() => chooser.current?.click()} className="px-5">
                  <FolderOpen aria-hidden className="size-5" /> {words.file}
                </Button>
                {hasWindows && (
                  <Button look="quiet" onClick={() => void showWindow()} className="px-5">
                    <AppWindow aria-hidden className="size-5" /> {words.window}
                  </Button>
                )}
              </>
            )}
          </div>
          <p className="mt-5 text-body text-pretty text-ink-quiet">{words.goes}</p>
          {!typed.trim() && !trouble && (
            <section aria-labelledby="try-one" className="mt-5">
              <h3 id="try-one" className="text-body font-semibold">
                {words.example}
              </h3>
              <button type="button" lang="en" onClick={() => onText(MESSAGE)} className="mt-2 min-h-12 w-full cursor-pointer rounded-card bg-blush px-4 py-2.5 text-left text-body font-medium text-pretty transition-colors duration-touch hover:bg-studio">
                {MESSAGE}
              </button>
            </section>
          )}
          <input ref={chooser} type="file" accept={LETTER_FILES.join(',')} aria-label={words.file} tabIndex={-1} className="sr-only" onChange={({ target }) => (target.files?.[0] && onFile(target.files[0]), (target.value = ''))} />
        </>
      )}
      <TextButton onClick={onCancel} className="mt-3 -ml-2 self-start">
        {words.cancel}
      </TextButton>
    </section>
  )
}
