// Yours, shorter, kinder: every way the text that stands there was put, and which one it is. One press and the other one stands there.
import { whatChanged } from '@kakite/core/about/changed'
import { Fragment, useState } from 'react'
import type { Version } from '../data/versions.ts'
import { usePasses } from '../use/passes.ts'
import { WAITS_MS, type Act } from './line.tsx'
import { useSignedAnswers } from './signed-answers.ts'

/** They look at their text and not up here, so it goes again soon. */
const STANDS_MS = 12_000
const CHANGED = 'What changed'

export function Versions({
  all,
  at,
  small,
  acts = [],
  pick,
  gone,
}: {
  all: readonly Version[]
  at: number
  /** In their own language, when it's written in another. */ small?: string | undefined
  /** When it was meant another way. */ acts?: readonly Act[] | undefined
  pick: (at: number) => void
  gone?: (() => void) | undefined
}) {
  const [isOpen, open] = useState(false),
    yours = all[0]!,
    isOther = at > 0,
    opens = isOther ? [{ says: CHANGED, does: () => open((is) => !is) }] : []
  usePasses(gone && (isOpen ? WAITS_MS : STANDS_MS), gone ?? (() => {}))
  // "Shorter" is a wish, also when one of them is called that. So only yours can be signed from here.
  useSignedAnswers([...(isOther ? [{ says: yours.name, does: () => pick(0) }] : []), ...opens, ...acts], false)
  return (
    <div className="tell versions" data-open={isOpen && isOther ? '' : undefined} role="status">
      <div className="vers">
        <div role="group" aria-label="Your versions">
          {all.map(({ name }, i) => (
            <button key={name} type="button" aria-pressed={i === at} onClick={() => i !== at && pick(i)}>
              {name}
            </button>
          ))}
        </div>
        {opens.map(({ says, does }) => (
          <button key={says} type="button" aria-expanded={isOpen} onClick={does}>
            {says}
          </button>
        ))}
        {acts.map(({ says, does }) => (
          <button key={says} type="button" onClick={does}>
            {says}
          </button>
        ))}
      </div>
      {small && <p className="in-short">{small}</p>}
      {isOpen && isOther && <Diff old={yours.words} words={all[at]!.words} />}
    </div>
  )
}

const CROSSED = { same: 'span', gone: 's', new: 'ins' } as const
function Diff({ old, words }: { old: string; words: string }) {
  return (
    <p className="diff" dir="auto">
      {whatChanged(old, words).map(({ words: part, is }, i) => {
        const Part = CROSSED[is],
          end = part.trimEnd()
        return (
          <Fragment key={i}>
            <Part>{end}</Part>
            {part.slice(end.length) || ' '}
          </Fragment>
        )
      })}
    </p>
  )
}
