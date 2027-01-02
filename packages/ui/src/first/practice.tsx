import { Undo2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isDueKind, type DueKind } from '@kakite/core/kept/due'
import { KEPT_NOTE } from '../engine/does.ts'
import type { Shows } from '../engine/say.ts'
import { useLook } from '../use/look.ts'
import { useEngine } from '../use/provider.tsx'
import { Capture } from './capture.tsx'
import { useAdvance } from './journey.ts'
import { Lend } from './lend.tsx'
import { ITS_THEIRS } from '../moments/their-code.tsx'
import { prompts, type Representative } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import { Ink } from './words.tsx'

export type Practice = {
  back: () => void
  next: () => void
  signing: boolean
  represents: Representative | undefined
}
const IS_SET: Record<DueKind, string> = {
  timer: 'Your timer is running.',
  alarm: 'Your alarm is set.',
  reminder: 'I’ll remind you.',
}
const readReplyMs = 2600
const readYoursMs = 1500
const showUndoMs = 3600
const showUndoneMs = 2000

function Maya({ children }: { children: ReactNode }) {
  return (
    <div className="fm-mail">
      <header>
        <img src="/first/gmail.svg" alt="" />
        <b>Maya</b>
        <span>Made up. It can’t be sent.</span>
      </header>
      <div className="fm-p">Lunch on Friday! Does one o’clock work for you?</div>
      <div className="fm-box live">{children}</div>
    </div>
  )
}

/** Intentionally isolated. No recipient, form submission, account or persistence. */
export function PracticeReply({ back, next, signing, represents }: Practice) {
  const [turn, take] = useState<'asked' | 'camera' | 'lent' | 'type' | 'landed'>(
    signing || represents ? 'asked' : 'type',
  )
  const [reply, write] = useState('')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (turn === 'type') field.current?.focus()
  }, [turn])
  useAdvance(turn === 'landed' ? readReplyMs : undefined, next)
  const lands = (words: string) => {
    write(words)
    take('landed')
  }
  if (turn === 'camera')
    return (
      <Capture prompt={prompts.mail} back={() => take('type')} type={() => take('type')} result={lands}>
        <Maya>
          <i className="caret" />
        </Maya>
      </Capture>
    )
  const canType = !represents && turn !== 'landed'
  return (
    <Stage
      words={prompts.mail}
      page
      back={back}
      represents={represents}
      once
      finish={turn === 'asked' ? () => take(represents ? 'lent' : 'camera') : undefined}
      ownsCamera={turn === 'landed' && !represents}
    >
      <Maya>
        {turn === 'landed' && (
          <span role="status">
            <Ink words={reply} />
          </span>
        )}
        {represents && turn !== 'landed' && <i className="caret" />}
        {canType && (
          <input
            ref={field}
            value={reply}
            onFocus={() => take('type')}
            autoComplete="off"
            aria-label="Your answer to Maya"
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && reply.trim()) next()
            }}
          />
        )}
      </Maya>
      {turn === 'lent' && represents && <Lend who={represents} says="fine" done={lands} />}
      <Actions>
        {turn === 'type' && (
          <button className="fm-or" onClick={next} disabled={!reply.trim()}>
            Done
          </button>
        )}
        {turn === 'landed' && signing && (
          <button className="fm-or" onClick={() => take('camera')}>
            Sign again
          </button>
        )}
        {turn !== 'landed' && (
          <button className="fm-quiet" onClick={next}>
            Skip
          </button>
        )}
      </Actions>
    </Stage>
  )
}

export function TryAction({ back, next, signing, represents, later }: Practice & { later: (words: string) => void }) {
  const look = useLook()
  const [turn, take] = useState<'asked' | 'camera' | 'lent' | 'type' | 'defer'>(
    signing || represents ? 'asked' : 'type',
  )
  const [typed, write] = useState('')
  const [said, say] = useState('')
  const ask = (words: string) => {
    if (words.trim()) say(words.trim())
  }
  if (turn === 'defer')
    return (
      <Stage page words="I can help with that after this." back={() => take('type')}>
        <p className="fm-yours">{typed}</p>
        <Actions>
          <button
            className="fm-go"
            onClick={() => {
              later(typed)
              next()
            }}
          >
            Keep it for later
          </button>
          <button className="fm-or" onClick={() => take('type')}>
            Try something else
          </button>
        </Actions>
      </Stage>
    )
  if (said)
    return (
      <DoesIt
        said={said}
        back={back}
        next={next}
        cannot={() => {
          write(said)
          say('')
          take('defer')
        }}
      />
    )
  if (turn === 'camera')
    return (
      <Capture
        prompt="What would you like me to do?"
        back={() => take('type')}
        type={() => take('type')}
        result={ask}
      />
    )
  const example = represents || look.letters === 'normal' ? 'Make the letters bigger.' : 'Make the letters smaller.'
  return (
    <Stage
      words={prompts.help}
      back={back}
      represents={represents}
      once={signing}
      finish={turn === 'asked' ? () => take(represents ? 'lent' : 'camera') : undefined}
    >
      <p>Anything you want done. Like this:</p>
      <div className="fm-asks">
        <button className="askit" onClick={() => ask(example)}>
          {example}
        </button>
      </div>
      {turn === 'lent' && represents && <Lend who={represents} says="bigger" done={ask} />}
      {turn === 'type' && (
        <form
          className="ask-here"
          onSubmit={(e) => {
            e.preventDefault()
            ask(typed)
          }}
        >
          <input
            aria-label="Your request"
            placeholder="Type a request"
            value={typed}
            onChange={(e) => write(e.target.value)}
          />
          {typed.trim() && <button className="fm-go">Ask</button>}
        </form>
      )}
      <Actions>
        <button className="fm-quiet" onClick={next}>
          Skip
        </button>
      </Actions>
    </Stage>
  )
}

type Doing = { said: string; back: () => void; next: () => void; cannot: () => void }
/** First your words, long enough to read. Then it happens, and you see that it did. */
function DoesIt({ said, back, next, cannot }: Doing) {
  const engine = useEngine()
  const [change, remember] = useState<{ says: string; undo?: (() => void) | undefined }>()
  const [undone, setUndone] = useState(false)
  useAdvance(change ? undefined : readYoursMs, () => {
    // Anything a plain rule can't do goes to a draft, never straight to a connected app.
    const shows: Shows = {
      did: (says, undo) => remember({ says, undo }),
      // What it says after Undo stands there already.
      tells: (says) => remember((had) => had ?? { says }),
      code: () => remember({ says: ITS_THEIRS }),
      asks: cannot,
      goesOn: cannot,
      several: cannot,
      inbox: cannot,
      letter: cannot,
      heap: cannot,
      papers: cannot,
      file: cannot,
      form: cannot,
      day: cannot,
      times: cannot,
      connects: cannot,
      kept: (one, undo) => remember({ says: isDueKind(one) ? IS_SET[one.kind] : KEPT_NOTE, undo }),
    }
    void engine.say.say(said, { inKakite: true, isPractice: true }, shows).then(({ isTaken }) => {
      if (!isTaken) cannot()
    })
  })
  useAdvance(!change ? undefined : undone ? showUndoneMs : showUndoMs, next)
  return (
    <Stage mine words={said} back={back}>
      {change && <p role="status">{undone ? 'Back as it was.' : change.says}</p>}
      {change?.undo && !undone && (
        <Actions>
          <button
            className="fm-or"
            onClick={() => {
              change.undo?.()
              setUndone(true)
            }}
          >
            <Undo2 aria-hidden />
            Undo
          </button>
        </Actions>
      )}
    </Stage>
  )
}
