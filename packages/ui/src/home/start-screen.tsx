import { Check } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Language } from '@app/core/i18n'
import { macWords } from '@app/core/i18n/mac'
import { askMac } from '@app/core/mac/ask'
import type { Settings } from '@app/core/mac/contract'
import { Button, TextButton } from '../components/button'
import type { Cutout } from '../signed/cutout'
import { Signer } from '../signed/signer'
import { KeyRecorder, ourKey } from './key-recorder'

const SHOWS_EVERY_MS = 6_000
const SHOWS = '/signers/thursday.mp4'
const STANDS = '/signers/you-rest.mp4'

async function finish() {
  await askMac('changeSettings', { hasStarted: true })
  await askMac('openHome', 'kept')
}

/**
 * The first thirty seconds: one real message to answer, in a window that lies low so the panel can hang over its middle.
 * Your words drop out of the panel into the box right below it.
 */
export function StartScreen({ settings, language }: { settings: Settings; language: Language }) {
  const { start, settings: words } = macWords(language)
  const [answer, setAnswer] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const isDone = answer.trim() !== ''

  // The cursor waits in the box: that's where the words go in every other app too.
  useEffect(() => {
    const focus = () => box.current?.focus()
    focus()
    addEventListener('focus', focus)
    return () => removeEventListener('focus', focus)
  }, [])

  return (
    <main className="start">
      <section className="start-letter" aria-label={start.from}>
        <span className="start-face studio">
          <img src="/signers/sam.webp" alt="" />
        </span>
        <div>
          <p className="text-body font-semibold">{start.from}</p>
          <p className="text-small text-ink-quiet">{start.subject}</p>
        </div>
        <p lang="en" className="start-says">
          {start.text}
        </p>
      </section>

      <section className="start-middle">
        <div className="start-how" key={isDone ? 'done' : 'how'}>
          {isDone ? (
            <>
              <Check aria-hidden className="size-10 text-accent" strokeWidth={2.5} />
              <h1 className="text-title font-semibold text-balance">{start.works}</h1>
              <Button look="primary" onClick={() => void finish()} className="mt-2">
                {start.next}
              </Button>
            </>
          ) : (
            <>
              <h1 className="text-title font-semibold">{start.title}</h1>
              <KeyRecorder onPick={ourKey('signKey')} keys={settings.signKey} label={words.signKey} size="big" language={language} words={words} />
              <p className="max-w-[26rem] text-body text-pretty">{start.press}</p>
            </>
          )}
        </div>
        <textarea ref={box} lang="en" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={start.reply} aria-label={start.reply} className="start-box" />
      </section>

      <Shows label={start.shows} />
      {!isDone && (
        <TextButton onClick={() => void finish()} className="start-skip">
          {start.skip}
        </TextButton>
      )}
    </main>
  )
}

/** Someone answering Sam the way you're about to. She stands still while you're looking elsewhere. */
function Shows({ label }: { label: string }) {
  const [cutout, setCutout] = useState<Cutout | null>()
  const ready = useCallback((next: Cutout | null | undefined) => setCutout(next), [])
  useEffect(() => {
    if (!cutout) return
    const work = new AbortController()
    const show = () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      void cutout.play(SHOWS, { signal: work.signal }).then(() => work.signal.aborted || cutout.rest(STANDS))
    }
    cutout.rest(STANDS)
    const first = setTimeout(show, 1_200)
    const again = setInterval(show, SHOWS_EVERY_MS * 2)
    return () => {
      work.abort()
      clearTimeout(first)
      clearInterval(again)
    }
  }, [cutout])
  return (
    <aside className="start-shows studio">
      <Signer still="/signers/you.webp" label={label} eager onReady={ready} />
    </aside>
  )
}
