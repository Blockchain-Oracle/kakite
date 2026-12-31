import { useEffect, useRef, useState } from 'react'
import { Actions } from './stage.tsx'

export function TypeWords({
  initial,
  accept,
  camera,
  represent,
}: {
  represent?: boolean
  initial: string
  accept: (text: string) => void
  camera?: (() => void) | undefined
}) {
  const [value, setValue] = useState(initial)
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [])
  const submit = () => {
    if (value.trim()) accept(value.trim())
  }
  return (
    <>
      <textarea
        ref={input}
        className="fm-big"
        rows={1}
        aria-label="Type something"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
      />
      {represent && <p>Sign-Speak receives the words you type to sign them for you.</p>}
      <Actions>
        <button className="fm-go" onClick={submit} disabled={!value.trim()}>
          {represent ? 'Sign for me' : 'That’s it'}
        </button>
        {camera && (
          <button className="fm-quiet" onClick={camera}>
            Use my camera
          </button>
        )}
      </Actions>
    </>
  )
}

export function FixWords({
  initial,
  accept,
  retry,
}: {
  initial: string
  accept: (text: string) => void
  retry: () => void
}) {
  const [words, change] = useState(() => initial.split(/\s+/))
  const [editing, edit] = useState<number>()
  const fixed = words.join(' ').trim()
  return (
    <>
      <div className="wrongline fm-yours">
        {words.map((word, i) => (
          <span key={i}>
            {i > 0 && ' '}
            {editing === i ? (
              <input
                aria-label="Correct this word"
                ref={(node) => {
                  if (node && node !== document.activeElement) node.select()
                }}
                value={word}
                onChange={(e) => change(words.with(i, e.target.value))}
                onBlur={() => edit(undefined)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
                }}
              />
            ) : (
              <button className="word-fix" onClick={() => edit(i)}>
                {word || '…'}
              </button>
            )}
          </span>
        ))}
      </div>
      <Actions>
        <button className="fm-go" disabled={!fixed} onClick={() => accept(fixed)}>
          It’s right now
        </button>
        <button className="fm-or" onClick={retry}>
          Show me again
        </button>
      </Actions>
    </>
  )
}

export function Disclosure() {
  return (
    <>
      <div className="fm-way run">
        <span className="fm-shot">
          <img src="/first/rest3.webp" alt="" />
        </span>
        <span className="fm-shot moves">
          <img src="/first/rest3.webp" alt="" />
        </span>
        <span className="word fm-yours" aria-hidden>
          Hello.
        </span>
        <span />
        <div>
          <b>Sign-Speak</b>reads your video. It may keep a copy, and learn from it.
        </div>
        <div>
          <b>OpenAI</b>gets the words. Never the video.
        </div>
      </div>
      <p>I keep no video, unless you save one.</p>
    </>
  )
}
