import { useEffect, useRef, useState } from 'react'
import type { Front, Look } from '@app/core/front/contract'
import { lookAt } from '@app/core/mind/api'
import { MOST_TO_READ } from '@app/core/constants/reading'
import { type Failure, SigningError } from '@app/core/signing/contract'
import { atOnce, fromFile, fromText } from './open-letter'
import { MESSAGE } from '@app/core/constants/samples'
import { ANSWERING, BEGUN, EXAMPLE, keptNow, LETTER, useKept } from './use-kept'
import { keptLetter } from './use-letter'

const MOST_LOOKS = 20
/** Looked at once, it's never asked again: not after a reload of the part, not on the way back from another page. */
const looks = new Map<string, Look>()
const remember = (of: string, look: Look) => {
  looks.set(of, look)
  const [oldest] = looks.keys()
  if (looks.size > MOST_LOOKS && oldest !== undefined) looks.delete(oldest)
}

/** What it says and what they want. Signing never waits for it. */
export type Looking = { look?: Look; isLooking: boolean }

export function useLook(front: Front | undefined, base?: string): Looking {
  const of = front && JSON.stringify(front)
  const [came, setCame] = useState<{ of: string; look?: Look }>()
  useEffect(() => {
    if (!of || looks.has(of)) return
    const stop = new AbortController()
    lookAt({ front: JSON.parse(of) as Front, base, signal: stop.signal }).then(
      (look) => {
        remember(of, look)
        setCame({ of, look })
      },
      () => stop.signal.aborted || setCame({ of }),
    )
    return () => stop.abort()
  }, [of, base])
  if (!of) return { isLooking: false }
  const look = looks.get(of) ?? (came?.of === of ? came.look : undefined)
  return { look, isLooking: !look && came?.of !== of }
}

/** On the web they show it themselves: pasted, dropped, photographed, or one still of a window. */
export function useFront(base?: string) {
  const [kept, keep] = useKept('session', LETTER)
  const [answering, setAnswering] = useKept('session', ANSWERING)
  const [isAdding, setIsAdding] = useState(false)
  const [isOpening, setIsOpening] = useState(false)
  const [trouble, setTrouble] = useState<Failure>()
  const [photo, setPhoto] = useState('')
  const work = useRef<AbortController>(undefined)
  const [begun, setBegun] = useKept('device', BEGUN)
  const [example, setExample] = useKept('session', EXAMPLE)
  // Whoever comes for the first time finds a message waiting for their answer. It stays for as long as they're here, unless they send it away.
  const isFirst = example === 'on' || (example === '' && begun === '')
  const letter = answering ? keptLetter(kept) : isFirst ? { english: MESSAGE } : undefined
  /** Ours is known by heart, so nobody is asked what it means. */
  const isOurs = letter?.english === MESSAGE
  // As they wrote it. The mind reads any language, and nothing is lost on the way.
  const front: Front | undefined = letter && { text: ('original' in letter && letter.original) || letter.english }
  const { look, isLooking } = useLook(isOurs ? undefined : front, base)

  const run = async (open: (signal: AbortSignal) => ReturnType<typeof fromText>) => {
    work.current?.abort()
    const { signal } = (work.current = new AbortController())
    setIsAdding(true)
    setTrouble(undefined)
    setIsOpening(true)
    try {
      const opened = await open(signal)
      if (signal.aborted) return
      keep(JSON.stringify(opened))
      setAnswering('yes')
      setIsAdding(false)
    } catch (error) {
      if (!signal.aborted) setTrouble(error instanceof SigningError ? error.failure : 'unknown')
    }
    if (!signal.aborted) setIsOpening(false)
  }
  const stopAdding = () => {
    work.current?.abort()
    setIsOpening(false)
    setTrouble(undefined)
    setIsAdding(false)
  }
  /** Words can be answered at once. If they aren't English, that's put right behind them, for reading it to them. */
  const openText = (text: string) => {
    if (!text.trim()) return
    if (text.length > MOST_TO_READ) {
      setIsAdding(true)
      return setTrouble('too-long')
    }
    const now = atOnce(text)
    const asItIs = JSON.stringify(now ?? { english: text.trim() })
    stopAdding()
    keep(asItIs)
    setAnswering('yes')
    if (now) return
    const { signal } = (work.current = new AbortController())
    void fromText(text, { base, signal }).then(
      (inEnglish) => signal.aborted || keptNow('session', LETTER) !== asItIs || keep(JSON.stringify(inEnglish)),
      () => {},
    )
  }
  const openFile = async (file: File) => {
    let shown = ''
    await run((signal) => fromFile(file, { base, signal, onPhoto: (small) => setPhoto((shown = URL.createObjectURL(small))) }))
    setPhoto((now) => (now === shown ? '' : now))
    if (shown) URL.revokeObjectURL(shown)
  }
  useEffect(() => () => work.current?.abort(), [])

  return {
    front,
    /** The same in English, for reading it to them. */
    english: letter?.english,
    isOurs,
    look,
    isLooking,
    adding: isAdding ? { isOpening, photo, trouble } : undefined,
    act: {
      add: () => setIsAdding(true),
      stopAdding,
      openText,
      openFile,
      /** They're done answering it. */
      letGo: () => {
        setAnswering('')
        setExample('off')
        setBegun('yes')
      },
      /** They have done something here, so the next visit starts with an empty sheet. */
      begin: () => {
        if (begun) return
        setExample(isFirst ? 'on' : 'off')
        setBegun('yes')
      },
    },
  }
}
export type FrontNow = ReturnType<typeof useFront>
