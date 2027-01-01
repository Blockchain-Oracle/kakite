// What Kakite says about what it remembers. Plain for now: how it looks comes from the design (`how-it-thinks.md`, "You see it"). What it says and does comes from `use/memory.ts`.
import { asFault } from '@kakite/core/faults'
import { asChange } from '@kakite/core/kept/kept'
import { isPerson } from '@kakite/core/memory/keeping'
import { asForgotten } from '@kakite/core/memory/forgetting'
import { linesTogether } from '@kakite/core/memory/says'
import type { Change } from '@kakite/core/kept/thing'
import { useEffect, useEffectEvent, useState } from 'react'
import { bringBack } from '../data/making.ts'
import { I_FORGOT, I_REMEMBER, type ToldBack } from '../engine/told-here.ts'
import { Own } from '../moments/sign-it.tsx'
import { Reply } from '../parts/reply.tsx'
import { asBefore, forgetThisComputer, newlyLearned, saidUntil } from '../use/memory.ts'
import { useNote } from '../use/note.ts'
import { useSave, useThings } from '../use/things.ts'

/** "Remember that…", "Forget that", "How did you know that?" `words`: what they signed, and `gone` the note it isn't. */
export function Told({
  told: { says, line, from, undo, asks, lines, hides },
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
    isDone = now !== undefined
  const wasRemembered = !isDone && line !== undefined && undo !== undefined
  return (
    <Reply
      small={hides ? undefined : isDone || line === undefined ? words : its.says}
      done={done}
      more={
        <div className="gap">
          {!isDone && asks ? (
            <>
              <button
                type="button"
                className="dark white"
                onClick={() => {
                  void forgetThisComputer()
                  doIt(asks.changes, { says: I_FORGOT })
                }}
              >
                {asks.yes}
              </button>
              <button type="button" className="dark" onClick={done}>
                Not now
              </button>
            </>
          ) : (
            <button type="button" className="dark white" onClick={done}>
              Good
            </button>
          )}
          {!isDone && lines && (
            <button type="button" className="dark" onClick={() => doIt(asForgotten(lines), { says: I_FORGOT })}>
              Forget it
            </button>
          )}
          {its.undo && (
            <button
              type="button"
              className="dark"
              onClick={() => doIt(its.undo!, wasRemembered ? { says: I_FORGOT } : { says: 'It’s back.' })}
            >
              Undo
            </button>
          )}
          {/* It was a sentence for somebody, and no word to Kakite. */}
          {wasRemembered && gone && (
            <button
              type="button"
              className="dark"
              onClick={() => {
                doIt([...undo, bringBack(gone, words)], { says: 'Kept as a note.' })
              }}
            >
              Write it instead
            </button>
          )}
        </div>
      }
    >
      {isDone || line === undefined ? <Own>{its.says}</Own> : <span className="fixes">{line}</span>}
      {!isDone && from && <span className="fine">{from}</span>}
    </Reply>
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
