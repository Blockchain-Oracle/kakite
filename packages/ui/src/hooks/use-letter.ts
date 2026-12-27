import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { IN_SHORT, LONG_LETTER, SHORT_WAIT_MS } from '@app/core/constants/reading'
import { findOut } from '@app/core/doing/api'
import { rememberLetter } from '@app/core/memory/later'
import { meaningOf } from '@app/core/reading/api'
import type { Letter } from '@app/core/reading/contract'
import { linesOf } from '@app/core/reading/sentences'
import { type Failure, SigningError } from '@app/core/signing/contract'
import { atOnce, fromFile, fromText } from './open-letter'
import { LETTER, useKept } from './use-kept'
import { mayRemember } from './use-memory'
import { useReader } from './use-reader'

/** The letter as it's kept in this tab, with the short version if they asked for one. */
export type OpenLetter = Letter & { short?: string }
export type Opening = 'letter' | 'picture' | 'short'

export function keptLetter(kept: string): OpenLetter | undefined {
  try {
    return kept ? (JSON.parse(kept) as OpenLetter) : undefined
  } catch {
    return undefined
  }
}

const allLines = ({ short, english }: OpenLetter) => [...linesOf(short ?? ''), ...linesOf(english)]

/** One letter: opened from anywhere, put into English if it has to be, and signed. */
export function useLetter(base?: string, /** The app it was picked in. */ app?: string) {
  const { view, send } = useReader(base)
  const [kept, keep] = useKept('session', LETTER)
  const [opening, setOpening] = useState<Opening>()
  const [trouble, setTrouble] = useState<Failure>()
  /** The photo being read, so they can see it's the right one. */
  const [photo, setPhoto] = useState('')
  const work = useRef<AbortController>(undefined)
  const asking = useRef<AbortController>(undefined)
  const letter = keptLetter(kept)

  const lay = (next: OpenLetter) => {
    keep(JSON.stringify(next))
    send({ type: 'open', lines: allLines(next) })
  }
  const shortOf = async ({ english }: OpenLetter, signal: AbortSignal) => {
    let short = ''
    for await (const part of findOut({ question: IN_SHORT, about: english, base, signal })) short = part.text
    return short
  }
  /** What it's about and what they want comes first. The letter lies there meanwhile, and without a short version she starts on that. */
  const shortFirst = async (next: OpenLetter) => {
    const { signal } = (work.current = new AbortController())
    setOpening('short')
    const short = await shortOf(next, AbortSignal.any([signal, AbortSignal.timeout(SHORT_WAIT_MS)])).catch(() => '')
    if (signal.aborted) return
    setOpening(undefined)
    if (short) lay({ ...next, short })
    send({ type: 'start' })
  }
  const show = (next: OpenLetter) => {
    lay(next)
    if (next.short || next.english.length < LONG_LETTER) return send({ type: 'start' })
    void shortFirst(next)
  }
  /** They'd rather have her start now, or somewhere else. */
  const tell: typeof send = (event) => {
    if (opening === 'short' && view.phase === 'ready' && event.type === 'start') {
      work.current?.abort()
      setOpening(undefined)
    }
    send(event)
  }
  /** Only the last thing asked for counts. */
  const run = async (as: Opening, doIt: (signal: AbortSignal) => Promise<OpenLetter>) => {
    work.current?.abort()
    const { signal } = (work.current = new AbortController())
    setTrouble(undefined)
    setOpening(as)
    try {
      const next = await doIt(signal)
      if (signal.aborted) return
      setOpening(undefined)
      show(next)
    } catch (error) {
      if (signal.aborted) return
      setOpening(undefined)
      setTrouble(error instanceof SigningError ? error.failure : 'unknown')
    }
  }

  const open = (text: string) => {
    if (!text.trim()) return
    const now = atOnce(text)
    if (!now) return void run('letter', (signal) => fromText(text, { base, signal }))
    work.current?.abort()
    setOpening(undefined)
    setTrouble(undefined)
    show(now)
  }
  const openFile = async (file: File) => {
    if (file.type.startsWith('text/')) return open(await file.text())
    let shown = ''
    await run('picture', (signal) => fromFile(file, { base, signal, onPhoto: (small) => setPhoto((shown = URL.createObjectURL(small))) }))
    setPhoto((now) => (now === shown ? '' : now))
    if (shown) URL.revokeObjectURL(shown)
  }
  const inShort = () => {
    if (!letter) return
    send({ type: 'pause' })
    void run('short', async (signal) => ({ ...letter, short: await shortOf(letter, signal) }))
  }
  /** They pressed a word they don't know. She stops, says what it means there, and waits. */
  const explain = (word: string, sentence: string) => {
    asking.current?.abort()
    const { signal } = (asking.current = new AbortController())
    send({ type: 'ask-word', word })
    meaningOf({ word, sentence }, { base, signal }).then(
      (meaning) => signal.aborted || send({ type: 'meaning', meaning }),
      (error: unknown) => signal.aborted || send({ type: 'no-meaning', trouble: error instanceof SigningError ? error.failure : 'unknown' }),
    )
  }
  const dropWord = () => {
    asking.current?.abort()
    send({ type: 'drop-word' })
  }
  const close = () => {
    work.current?.abort()
    asking.current?.abort()
    setOpening(undefined)
    setTrouble(undefined)
    keep('')
    send({ type: 'close' })
  }

  // Coming back to the page, the letter is still there, and she waits to be asked.
  const onReturn = useEffectEvent(() => {
    if (letter && view.phase === 'empty') send({ type: 'open', lines: allLines(letter) })
  })
  useEffect(() => {
    if (kept) onReturn()
  }, [kept])
  const onReadThrough = useEffectEvent(() => {
    if (letter) void rememberLetter({ text: letter.original ?? letter.english, app, base }, mayRemember).catch(() => {})
  })
  const isReadThrough = view.phase === 'done'
  useEffect(() => {
    if (isReadThrough) onReadThrough()
  }, [isReadThrough])
  useEffect(
    () => () => {
      work.current?.abort()
      asking.current?.abort()
    },
    [],
  )

  return { view, letter, opening, photo, trouble, send: tell, act: { open, openFile, inShort, close, explain, dropWord } }
}
