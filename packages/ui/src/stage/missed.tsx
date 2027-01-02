// "What did I miss?" A white paper comes over the page: first what mattered, which is signed, and then all of it in the order it was said.
import type { Theirs } from '@kakite/core/talk/talk'
import { whyMissed } from '@kakite/core/talk/trouble'
import { LOST_NOT } from '../engine/signer.ts'
import { Button } from '../parts/button.tsx'
import { nameIn } from './laid.tsx'
import type { OnStage } from './on-stage.ts'
import { Runs } from './theirs.tsx'

export function Missed({ on: { talk, now } }: { on: OnStage }) {
  const { missed, isForgetting, lines, signer } = now
  if (!missed) return null
  const all = lines.filter((one): one is Theirs => one.by === 'them' && !one.isDraft && one.at >= missed.since),
    /** It was so little that whoever signs just goes through it. */ these = missed.is === 'again' ? missed.these : []
  return (
    <section className="talk-while" aria-label="What you missed">
      <h2>What you missed, from the beginning</h2>
      {missed.is !== 'again' && (
        <p className="talk-short" role="status" dir="auto">
          {missed.is === 'here'
            ? missed.words
            : missed.is === 'reading'
              ? 'One moment'
              : whyMissed({ why: missed.why, isForgetting })}
        </p>
      )}
      {missed.is === 'here' && missed.lostNot && <p className="talk-none">{LOST_NOT}</p>}
      {missed.is === 'not' && missed.why && (
        <div className="gap">
          <Button onClick={talk.missed}>Try again</Button>
          <Button look="plain" onClick={talk.lastWords}>
            Sign the last words
          </Button>
        </div>
      )}
      <ol>
        {all.map((line) => (
          <li key={line.id} data-signed={these.includes(line.id) ? '' : undefined}>
            <b>{nameIn(now, line)}</b>
            <span dir="auto">
              {these.includes(line.id) ? (
                <Runs signer={signer} line={line}>
                  {line.english ?? line.words}
                </Runs>
              ) : (
                (line.english ?? line.words)
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
