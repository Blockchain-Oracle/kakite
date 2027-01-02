// "What's the code Google sent me?" Nobody reads it out and nobody looks for it: it's for their own eyes, so this only opens where it came.
import { use } from 'react'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { usePasses } from '../use/passes.ts'
import type { Way } from '../engine/say.ts'
import { OwnSays } from './sign-it.tsx'
import { ToldCard } from './told-card.tsx'

export const ITS_THEIRS = 'That’s a code to sign in. Look at it yourself.'
/** Long enough to read it and to reach for the button. */
const STANDS_MS = 14_000

/** `ways`: where it can have come. None, when it can't be opened from here. */
export function TheirCode({ ways, done }: { ways: readonly Way[]; done: () => void }) {
  usePasses(use(AnswerOnPaper) ? undefined : STANDS_MS, done)
  return (
    <div className="their-code">
      <ToldCard
        title={ITS_THEIRS}
        answers={ways.map(({ says, does }) => ({
          says,
          isMain: ways.length === 1,
          does: () => {
            done()
            does()
          },
        }))}
        close={done}
      />
      <OwnSays words={ITS_THEIRS} />
    </div>
  )
}
