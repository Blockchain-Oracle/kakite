// "What did I miss?" beside a meeting: what mattered, which is signed, and under it all of it, the newest first. Here they also say what it's about, and tell the others that it's written down.
import type { Line } from '@kakite/core/talk/talk'
import { whyMissed } from '@kakite/core/talk/trouble'
import { speakerOf } from '@kakite/core/talk/what-stands-beside'
import { useState } from 'react'
import { LOST_NOT } from '../engine/signer.ts'
import { Face } from '../parts/face.tsx'
import { typeHere } from '../parts/focus.ts'
import { useMe } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'
import type { OnStage } from './on-stage.ts'
import { Runs } from './theirs.tsx'
import { useTypesAtNotch } from './types.tsx'

/** It only ever gets there by your hand. */
const ITS_WRITTEN_DOWN = 'Somebody signs this meeting to me, and the words are written down for me.'

const wasHeard = (one: Line) => (one.by === 'them' ? !one.isDraft : one.is === 'said')

export function MissedHere({ on: { talk, now } }: { on: OnStage }) {
  const engine = useEngine(),
    [isAbout, setIsAbout] = useState(false),
    me = useMe().data?.person?.name ?? 'You',
    { missed, lines, signer, isForgetting } = now
  if (!missed) return null
  const all = lines.filter((one) => wasHeard(one) && one.at >= missed.since).toReversed(),
    these = missed.is === 'again' ? missed.these : []
  return (
    <>
      <div className="plate-missed">
        {missed.is !== 'again' && (
          <h2 role="status" dir="auto">
            {missed.is === 'here'
              ? missed.words
              : missed.is === 'reading'
                ? 'One moment'
                : whyMissed({ why: missed.why, isForgetting })}
          </h2>
        )}
        {missed.is === 'here' && missed.lostNot && <p className="plate-later">{LOST_NOT}</p>}
        {missed.is === 'not' && missed.why && (
          <div className="plate-acts">
            <button type="button" onClick={talk.missed}>
              Try again
            </button>
            <button type="button" onClick={talk.lastWords}>
              Sign the last words
            </button>
          </div>
        )}
        <ol>
          {all.map((line) => {
            const who = line.by === 'them' ? speakerOf(now, line) : undefined
            return (
              <li key={line.id}>
                {who?.isNew ? (
                  <span className="face" data-unknown="" aria-hidden>
                    {who.n ?? '?'}
                  </span>
                ) : (
                  <Face name={who?.name ?? me} />
                )}
                <b dir="auto">{who?.name ?? 'You'}</b>
                <p dir="auto">
                  {line.by === 'them' && these.includes(line.id) ? (
                    <Runs signer={signer} line={line}>
                      {line.english ?? line.words}
                    </Runs>
                  ) : line.by === 'them' ? (
                    (line.english ?? line.words)
                  ) : (
                    line.words
                  )}
                </p>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="plate-wide">
        {isAbout ? (
          <About
            got={(words) => {
              setIsAbout(false)
              engine.inApp.isAbout(words)
            }}
            close={() => setIsAbout(false)}
          />
        ) : (
          <button type="button" onClick={() => setIsAbout(true)}>
            What’s it about?
          </button>
        )}
        <button type="button" onClick={() => engine.stage.copies(ITS_WRITTEN_DOWN)}>
          Tell them it’s written down
        </button>
      </div>
    </>
  )
}

/** Names and words nobody could know how to write. From then on they're written right. */
function About({ got, close }: { got: (words: string) => void; close: () => void }) {
  const [words, setWords] = useState('')
  useTypesAtNotch()
  return (
    <form
      onSubmit={(sent) => {
        sent.preventDefault()
        if (words.trim()) got(words.trim())
        else close()
      }}
    >
      <input
        ref={typeHere}
        value={words}
        placeholder="Dr Okafor, about the Lagos site"
        aria-label="Who’s there, and what it’s about"
        autoComplete="off"
        onChange={(typed) => setWords(typed.target.value)}
        onKeyDown={(press) => {
          if (press.key !== 'Escape') return
          press.stopPropagation()
          close()
        }}
      />
    </form>
  )
}
