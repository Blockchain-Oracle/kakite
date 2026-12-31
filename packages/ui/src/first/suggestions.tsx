import { useState } from 'react'
import { Above } from './above.tsx'
import { affirmative, Capture } from './capture.tsx'
import { allowSuggestions, useAdvance } from './journey.ts'
import { useEngine } from '../use/provider.tsx'
import type { Practice } from './practice.tsx'
import { prompts } from './prompts.ts'
import { Actions, Stage } from './stage.tsx'
import { Ink } from './words.tsx'

const lookAtOfferMs = 2800
const readAnswerMs = 1700

function Daniel() {
  return (
    <div className="fm-mail wa">
      <header>
        <img src="/first/whatsapp-icon.svg" alt="" />
        <b>Daniel</b>
        <span>Made up.</span>
      </header>
      <div className="fm-p">Dinner at my house, Saturday at 7?</div>
    </div>
  )
}

/** Shows one suggestion, and asks. This one is yours: whoever signs for you doesn't answer it, and doesn't say again what you pressed. */
export function Suggestions({ back, next, represents, signing }: Practice) {
  const engine = useEngine()
  const [turn, take] = useState<'asked' | 'shown' | 'camera' | 'landed'>('asked')
  const [answer, write] = useState('')
  const [saving, save] = useState(false)
  const [issue, problem] = useState('')
  useAdvance(turn === 'shown' && signing && !issue ? lookAtOfferMs : undefined, () => take('camera'))
  useAdvance(turn === 'landed' ? readAnswerMs : undefined, next)
  async function choose(yes: boolean, signed = '') {
    if (saving) return
    save(true)
    try {
      await allowSuggestions(engine, yes)
    } catch {
      save(false)
      take('shown')
      problem('I couldn’t save that. Try again.')
      return
    }
    if (signed) lands(signed)
    else next()
  }
  const lands = (words: string) => {
    write(words)
    take('landed')
  }
  if (turn === 'camera')
    return (
      <Capture
        confirmYes
        prompt={prompts.offer}
        back={() => take('shown')}
        type={() => {
          take('shown')
          problem('Choose one of these.')
        }}
        result={(words) => {
          take('shown')
          if (affirmative(words)) void choose(true, words)
          else if (/^(no|only when i ask|no thanks)[.!]?$/i.test(words.trim())) void choose(false)
          else problem('I read “' + words + '”. Choose one of these.')
        }}
      >
        <Daniel />
      </Capture>
    )
  return (
    <Stage
      page
      words={prompts.offer}
      back={back}
      represents={represents}
      once
      finish={turn === 'asked' ? () => take('shown') : undefined}
    >
      <Daniel />
      {turn === 'shown' && (
        <Above is="offer">
          <div className="suggests">
            <img alt="" src="/first/calendar.svg" />
            <span>
              Put it in your calendar?<small>Dinner at Daniel’s, Saturday 19:00</small>
            </span>
          </div>
        </Above>
      )}
      {issue && <p role="status">{issue}</p>}
      <Actions>
        {/* Where the buttons were. Under the message it would look like an answer to Daniel. */}
        {turn === 'landed' && (
          <div className="fm-mine fm-yours" role="status">
            <Ink words={answer} />
          </div>
        )}
        {(turn === 'asked' || turn === 'shown') && (
          <>
            <button className="fm-go" disabled={saving} onClick={() => void choose(true)}>
              Yes
            </button>
            <button className="fm-or" disabled={saving} onClick={() => void choose(false)}>
              Only when I ask
            </button>
          </>
        )}
        {turn === 'shown' && signing && issue && (
          <button className="fm-quiet" disabled={saving} onClick={() => take('camera')}>
            Sign my answer
          </button>
        )}
      </Actions>
    </Stage>
  )
}
