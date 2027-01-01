// What Kakite remembers, in the moment it learns it, uses it or forgets it: “I’ll remember”, “I remembered”, “I’ve forgotten that.” What it says and does comes from `use/memory.ts`.
import { asFault } from '@kakite/core/faults'
import { asChange } from '@kakite/core/kept/kept'
import { isPerson } from '@kakite/core/memory/keeping'
import { asForgotten } from '@kakite/core/memory/forgetting'
import { linesTogether } from '@kakite/core/memory/says'
import type { Change } from '@kakite/core/kept/thing'
import { Undo2, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { bringBack } from '../data/making.ts'
import { I_FORGOT, I_REMEMBER, type ToldBack } from '../engine/told-here.ts'
import { Own } from './sign-it.tsx'
import { Button } from '../parts/button.tsx'
import { useIsNotch } from '../parts/which-window.tsx'
import { usePasses } from '../use/passes.ts'
import { UNDO_MS } from './line.tsx'
import { asBefore, forgetThisComputer, newlyLearned, saidUntil } from '../use/memory.ts'
import { useNote } from '../use/note.ts'
import { useSave, useThings } from '../use/things.ts'

const Quiet = ({ does, children }: { does: () => void; children: string }) => (
  <button type="button" onClick={does}>
    {children}
  </button>
)
/** Long enough to read a line and to want it back. */
const READ_MS = 9_000
/** "Remember that…", "Forget that", "How did you know that?" `words`: what they signed, and `gone` the note it isn't. */
export function Told({
  told: { says, line, from, undo, asks, lines },
  words,
  gone,
  done,
}: {
  told: ToldBack
  words: string
  gone: Change | undefined
  done: () => void
}) {
  const save = useSave(),
    tell = useNote(),
    [now, setNow] = useState<{ says: string; undo?: Change[] }>()
  const doIt = (changes: Change[], then: { says: string; undo?: Change[] }) => {
    void Promise.all(changes.map((one) => save(one))).catch((error) => tell({ words: asFault(error).says }))
    setNow(then)
  }
  const its = now ?? { says, ...(undo && { undo }) },
    isDone = now !== undefined,
    isLine = !isDone && line !== undefined,
    wasRemembered = isLine && undo !== undefined,
    isNotch = useIsNotch()
  // Over their work it's read and gone. A question stays until they say something.
  usePasses(!isNotch || asks ? undefined : isDone ? UNDO_MS : READ_MS, done)
  const { undo: last } = its,
    back = last && (() => doIt(last, { says: wasRemembered ? I_FORGOT : 'It’s back.' }))
  return (
    <section className="remembers" role="status">
      {isLine ? (
        <>
          <small>{its.says}</small>
          <p dir="auto">{line}</p>
        </>
      ) : (
        <p className="told" dir="auto">
          <Own>{its.says}</Own>
        </p>
      )}
      <div className="since">
        {isLine && from && <small>{from}</small>}
        {!isDone && asks && (
          <>
            <Button
              look="bad"
              onClick={() => {
                void forgetThisComputer()
                doIt(asks.changes, { says: I_FORGOT })
              }}
            >
              {asks.yes}
            </Button>
            <Quiet does={done}>Not now</Quiet>
          </>
        )}
        {!isDone && lines && <Quiet does={() => doIt(asForgotten(lines), { says: I_FORGOT })}>Forget it</Quiet>}
        {/* It was a sentence for somebody, and no word to Kakite. */}
        {wasRemembered && gone && (
          <Quiet does={() => doIt([...undo, bringBack(gone, words)], { says: 'Kept as a note.' })}>
            Write it instead
          </Quiet>
        )}
        {back && (
          <button type="button" className="round" aria-label="Undo" title="Undo" onClick={back}>
            <Undo2 size={23} aria-hidden />
          </button>
        )}
        {!isNotch && !asks && (
          <button type="button" className="round" aria-label="Close" onClick={done}>
            <X size={21} aria-hidden />
          </button>
        )}
      </div>
    </section>
  )
}

/** "I'll remember: You like short messages." One line at the bottom, beside what they asked for. */
export function useTellsLine() {
  const save = useSave(),
    tell = useNote()
  return ({ line, undo }: { line: string; undo: () => Change[] }) =>
    tell({
      words: `${I_REMEMBER}: ${line}`,
      undo: () => {
        void Promise.all(undo().map((one) => save(one))).then(
          () => tell({ words: I_FORGOT }),
          (error) => tell({ words: asFault(error).says }),
        )
      },
    })
}

/** Not at the same moment as "Sent". */
const AFTER_SENT_MS = 1_000
/** Whoever a letter went to is somebody they'd call "Dad" from now on. It's said once on each device, and never while a letter still counts down. */
export function useSaysWhoThatWas(
  say: ReturnType<typeof useTellsLine>,
  /** Nothing of theirs is in the way. */ isFree = true,
) {
  const { remembered, cards } = useThings(),
    isBusy = cards.some(({ stands }) => stands === 'counting' || stands === 'sending')
  const [first] = newlyLearned(remembered.filter(isPerson)),
    key = first && `${first.id} ${first.body.from.at}`
  const tellIt = useEffectEvent(() => {
    const all = newlyLearned(remembered.filter(isPerson)).filter(
      ({ body: { from } }) =>
        from.job === first?.body.from.job && from.card === (from.job ? from.card : first?.body.from.card),
    )
    if (!all.length || document.visibilityState !== 'visible') return
    saidUntil(
      all
        .map(({ body: { from } }) => from.at)
        .toSorted()
        .at(-1)!,
    )
    say({ line: linesTogether(all), undo: () => all.map((one) => asBefore(asChange(one))) })
  })
  useEffect(() => {
    if (!key || isBusy || !isFree) return
    let timer = setTimeout(tellIt, AFTER_SENT_MS)
    // They were somewhere else when it went. Then it's told when they're back: nothing about their people is kept without them seeing it.
    const isBack = () => {
      clearTimeout(timer)
      if (document.visibilityState === 'visible') timer = setTimeout(tellIt, AFTER_SENT_MS)
    }
    document.addEventListener('visibilitychange', isBack)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', isBack)
    }
  }, [key, isBusy, isFree])
}
