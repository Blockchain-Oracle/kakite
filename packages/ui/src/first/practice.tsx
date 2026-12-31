import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Undo2 } from 'lucide-react'
import { firstAction } from '../data/first-action.ts'
import { useLook } from '../data/look.ts'
import { affirmative, Capture } from './capture.tsx'
import { allowSuggestions, useAdvance } from './journey.ts'
import { prompts, type Representative } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'

type Practice = { back: () => void; next: () => void; signing: boolean; represents: Representative | undefined }
const readReplyMs = 2600
const showUndoMs = 3600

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
  const [input, choose] = useState<'intro' | 'sign' | 'type' | 'landed'>(signing ? 'intro' : 'type')
  const [reply, write] = useState('')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (input === 'type') field.current?.focus()
  }, [input])
  useAdvance(input === 'landed' ? readReplyMs : undefined, next)
  if (input === 'sign')
    return (
      <Capture
        prompt={prompts.mail}
        back={() => choose('type')}
        type={() => choose('type')}
        result={(words) => {
          write(words)
          choose('landed')
        }}
      >
        <Maya>
          <i className="caret" />
        </Maya>
      </Capture>
    )
  return (
    <Stage
      words={prompts.mail}
      page
      back={back}
      represents={represents}
      once
      finish={input === 'intro' ? () => choose('sign') : undefined}
      ownsCamera={input === 'landed'}
    >
      <Maya>
        {input === 'landed' ? (
          <span role="status">{reply}</span>
        ) : (
          <input
            ref={field}
            value={reply}
            onFocus={() => choose('type')}
            autoComplete="off"
            aria-label="Your answer to Maya"
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && reply.trim()) next()
            }}
          />
        )}
      </Maya>
      <Actions>
        {input !== 'intro' && (
          <button className="fm-go" onClick={next} disabled={!reply.trim()}>
            Done
          </button>
        )}
        {signing && input !== 'intro' && (
          <button className="fm-or" onClick={() => choose('sign')}>
            Sign again
          </button>
        )}
        <button className="fm-quiet" onClick={next}>
          Skip
        </button>
      </Actions>
    </Stage>
  )
}

export function TryAction({ back, next, signing, represents, later }: Practice & { later: (words: string) => void }) {
  const look = useLook(),
    { letters } = look
  const [input, choose] = useState<'intro' | 'sign' | 'type' | 'defer'>(signing ? 'intro' : 'type')
  const [typed, write] = useState('')
  const [change, remember] = useState<NonNullable<ReturnType<typeof firstAction>> & { words: string }>()
  const [undone, undo] = useState(false)
  useAdvance(change && !undone ? showUndoMs : undefined, next)
  const ask = (words: string) => {
    if (!words.trim()) return
    const applied = firstAction(words, look)
    if (!applied) {
      write(words)
      choose('defer')
      return
    }
    remember({ ...applied, words })
  }
  if (change)
    return (
      <Stage mine words={change.words} back={back}>
        <p role="status">{undone ? 'Back as it was.' : change.says}</p>
        <Actions>
          {change.undo && !undone && (
            <button
              className="fm-or"
              onClick={() => {
                change.undo?.()
                undo(true)
              }}
            >
              <Undo2 aria-hidden />
              Undo
            </button>
          )}
          <button className="fm-quiet" onClick={next}>
            Done
          </button>
        </Actions>
      </Stage>
    )
  if (input === 'sign')
    return (
      <Capture
        prompt="What would you like me to do?"
        back={() => choose('type')}
        type={() => choose('type')}
        result={ask}
      />
    )
  if (input === 'defer')
    return (
      <Stage page words="I can help with that after this." back={() => choose('type')}>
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
          <button className="fm-or" onClick={() => choose('type')}>
            Try something else
          </button>
        </Actions>
      </Stage>
    )
  const example = letters === 'normal' ? 'Make the letters bigger.' : 'Make the letters smaller.'
  return (
    <Stage
      words={prompts.help}
      back={back}
      represents={represents}
      once={signing}
      finish={input === 'intro' ? () => choose('sign') : undefined}
    >
      <p>Anything you want done. Like this</p>
      <div className="fm-asks">
        <button className="askit" onClick={() => ask(example)}>
          {example}
        </button>
      </div>
      {input === 'type' && (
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

export function Suggestions({ back, next, represents, signing }: Practice) {
  const [shown, show] = useState(false)
  const [listening, listen] = useState(false)
  const [saving, save] = useState(false)
  const [issue, problem] = useState('')
  async function choose(yes: boolean) {
    if (saving) return
    save(true)
    try {
      await allowSuggestions(yes)
      next()
    } catch {
      save(false)
      problem('I couldn’t save that. Try again.')
    }
  }
  if (listening)
    return (
      <Capture
        confirmYes
        prompt="Do you want suggestions from me?"
        back={() => listen(false)}
        type={() => listen(false)}
        result={(words) => {
          listen(false)
          if (affirmative(words)) void choose(true)
          else if (/^(no|only when i ask|no thanks)[.!]?$/i.test(words.trim())) void choose(false)
          else problem('I read “' + words + '”. Please choose below.')
        }}
      />
    )
  return (
    <Stage
      page
      words={prompts.offer}
      back={back}
      represents={represents}
      once
      finish={() => show(true)}
      top={
        shown && (
          <div className="first-camera example">
            <img alt="" src="/first/calendar.svg" />
            <span>
              Put it in your calendar?<small>Dinner at Daniel’s, Saturday 19:00</small>
            </span>
          </div>
        )
      }
    >
      <div className="fm-mail wa">
        <header>
          <img src="/first/whatsapp-icon.svg" alt="" />
          <b>Daniel</b>
          <span>Example</span>
        </header>
        <div className="fm-p">Dinner at my house, Saturday at 7?</div>
      </div>
      {issue && <p role="status">{issue}</p>}
      <Actions>
        <button className="fm-go" disabled={saving} onClick={() => void choose(true)}>
          Yes
        </button>
        <button className="fm-or" disabled={saving} onClick={() => void choose(false)}>
          Only when I ask
        </button>
        {signing && (
          <button className="fm-quiet" disabled={saving} onClick={() => listen(true)}>
            Sign my answer
          </button>
        )}
      </Actions>
    </Stage>
  )
}
