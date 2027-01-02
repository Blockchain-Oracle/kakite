// What isn't right, in one line under the words, with what to press. Whoever signs can sign it too.
import { canSignTrouble, type Trouble } from '@kakite/core/talk/trouble'
import { Hand } from 'lucide-react'
import type { OnStage } from './on-stage.ts'

export function Note({ on, it: { is, says, more, acts = [] } }: { on: OnStage; it: Trouble }) {
  const { now, signs, signer, talk } = on
  return (
    <div className="stage-note" role="status" data-is={is} data-bare={says ? undefined : ''}>
      {says && (
        <p>
          {says}
          {more && <small>{more}</small>}
        </p>
      )}
      <div>
        {acts.map(([name, does]) => (
          <button key={name} type="button" onClick={does}>
            {name}
          </button>
        ))}
        {signer && says && canSignTrouble(now, signs) && (
          <button
            type="button"
            className="stage-signs-it"
            aria-label="Sign it to me"
            title="Sign it to me"
            onClick={() => talk.tells([says, more].filter(Boolean).join(' '))}
          >
            <Hand size={19} aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}
