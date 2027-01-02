// “Warmer” and “Shorter” beside Send, when an answer would sound cold to whoever reads it. Nobody tells them that it does.
// It only says what they said in other words, and the arrow brings theirs back. Signed, it works on any message that waits.
import { gapsIn, type ToCards } from '@kakite/core/cards/card'
import { isSend } from '@kakite/core/cards/says'
import { mayBeSaid, wayAsked, wayBefore, waysFor, WAY_SAYS, type Way } from '@kakite/core/cards/tone'
import { asFault } from '@kakite/core/faults'
import type { MyCard } from '@kakite/core/kept/kept'
import { givesSecret } from '@kakite/core/memory/never'
import { Undo2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../parts/button.tsx'
import { useInOtherWords } from '../use/things.ts'

/** Signed about a message with a password in it: nobody but them reads that one (rule 28). */
export const NOT_READ = 'I don’t read passwords. Press the words to change them.'
/** “Send.”, signed before it's there. */
export const STILL_WRITTEN = 'It’s still being written'
const COULDNT = {
  warmer: 'I couldn’t make it warmer without saying something you didn’t. So it stays as it is.',
  shorter: 'I couldn’t make it shorter without leaving out something they need. So it stays as it is.',
}

export function useTone(card: MyCard, act: (asked: ToCards) => Promise<unknown>) {
  const { id, print, words, ways } = card,
    inOtherWords = useInOtherWords()
  /** Somebody writes it once more right now. */
  const [writes, setWrites] = useState<Way>(),
    /** The print it was asked about. */ [asked, setAsked] = useState<string>(),
    [failed, setFailed] = useState<{ print: string; says: string }>(),
    /** They came a moment ago, and the marker runs over them once. */ [fresh, setFresh] = useState<string>()
  const may = isSend(card) && card.to.length > 0 && !card.fixed && !gapsIn(card).length && mayBeSaid(words),
    /** Only under an answer. With a few of them to pick from, another one is already there. */
    stand = may && card.asked && !card.answers ? waysFor(words, ways) : [],
    before = wayBefore(words, ways)

  /** `its`: as it was saved just now, when they were still typing. */
  const make = async (way: Way, its: MyCard) => {
    if (writes) return
    setWrites(way)
    setAsked(its.print)
    setFailed(undefined)
    try {
      const [now] = await inOtherWords({ id, print: its.print, way })
      setFresh(now?.words)
    } catch (error) {
      const { code, says } = asFault(error)
      setFailed({ print: its.print, says: code === 'not-written' ? COULDNT[way] : says })
    }
    setWrites(undefined)
  }
  const back = async () => {
    if (!before || writes) return
    setAsked(print)
    setFresh(before.words)
    await act({ do: 'change', id, print, words: before.words })
  }
  return {
    isWriting: writes !== undefined,
    make,
    back,
    /** What the arrow brings back. */ before: before?.words,
    /** Did it change because they asked for it here? `was` is how it stood before. */
    isFromHere: (was: string) => asked === was,
    /** What they signed about it. Nothing: it was about something else. */
    heard(said: string): Way | 'back' | 'not-read' | undefined {
      const way = wayAsked(said)
      if (way === 'back') return before && 'back'
      if (!way) return undefined
      return givesSecret(words) ? 'not-read' : may ? way : undefined
    },
    marks: (its: ReactNode) =>
      writes ? (
        <span className="being-written">{its}</span>
      ) : fresh === words ? (
        <span key={words} className="just-written">
          {its}
        </span>
      ) : (
        its
      ),
    says: failed?.print === print ? failed.says : undefined,
    /** Right after Send. */
    buttons: (press: (way: Way) => void, isBusy: boolean) =>
      stand.map((way) => (
        <Button key={way} look="plain" disabled={isBusy} onClick={() => press(way)}>
          {WAY_SAYS[way]}
        </Button>
      )),
    /** Beside the bin. */
    arrow: (press: () => void, isBusy: boolean) =>
      before && (
        <Button
          look="round"
          aria-label="Undo"
          title={before.way === 'yours' ? 'Your own words' : 'Undo'}
          disabled={isBusy}
          onClick={press}
        >
          <Undo2 size={20} aria-hidden />
        </Button>
      ),
  }
}
