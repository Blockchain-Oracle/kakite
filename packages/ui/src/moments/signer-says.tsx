// What's beside whoever signs to you: that they're on their way, or can't come, and the few words that can be pressed or signed. At the notch it hangs there, on Home's paper the buttons lie in its last row, and everywhere else it's in the black shape.
import type { SignerPress, ToPress } from '@kakite/core/signing/to-press'
import { RotateCw } from 'lucide-react'
import { useRef, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { useEnter } from '../frame/enter.tsx'
import { Button } from '../parts/button.tsx'
import { usePasses } from '../use/passes.ts'
import type { TheirSigning } from '../use/the-signer.ts'
import { Pills, Tells } from './line.tsx'

type Does = { press: (is: SignerPress) => void; close: () => void }

/** Whether the black shape has anything of it to show. */
export const hangsInShape = ({ tells, acts }: TheirSigning, isOnPaper: boolean) =>
  Boolean(tells && !(isOnPaper && tells.isQuiet && !tells.words)) || (acts.length > 0 && !isOnPaper)

export function SignerSays({
  its,
  press,
  close,
  row,
  hasStop = false,
}: {
  its: TheirSigning
  /** The last row of the paper it's about. */ row?: HTMLElement | undefined
  /** “Stop” stands beside their small picture already. */ hasStop?: boolean
} & Does) {
  const enter = useEnter(),
    it = useRef<HTMLDivElement>(null),
    { tells, staysMs } = its,
    acts = hasStop ? its.acts.filter(({ is }) => is !== 'stop') : its.acts
  usePasses(
    staysMs,
    () => {
      close()
      its.lost?.()
    },
    it,
  )
  const isTold = tells && !(row && tells.isQuiet && !tells.words),
    can: ReactNode = !isTold ? null : tells.can === 'sign in' ? (
      <button type="button" className="main" onClick={() => enter()}>
        Sign in
      </button>
    ) : (
      tells.can === 'try again' && (
        <button type="button" className="again" aria-label="Try again" title="Try again" onClick={() => press('again')}>
          <RotateCw size={21} strokeWidth={2.2} aria-hidden />
        </button>
      )
    ),
    canAgain = Boolean(isTold && tells.can === 'try again'),
    inRow = Boolean(row)
  return (
    <>
      {row &&
        acts.length > 0 &&
        createPortal(<InRow acts={acts} press={press} itsRef={it} look={row.dataset.look} />, row)}
      {hangsInShape({ ...its, acts }, inRow) && (
        <div ref={row ? undefined : it} className="tell signer-says" data-again={canAgain || undefined}>
          {isTold && <Tells small={tells.small}>{tells.says}</Tells>}
          {isTold && tells.words && (
            <p className="their-text" dir="auto">
              {tells.words}
            </p>
          )}
          {canAgain ? (
            can
          ) : (
            <Pills
              acts={
                inRow
                  ? []
                  : acts.map(({ is, says, isMain }) => ({ says, isMain: Boolean(isMain), does: () => press(is) }))
              }
            >
              {can}
            </Pills>
          )}
        </div>
      )}
    </>
  )
}

/** On a paper they take the place of “Sign it to me”. */
const InRow = ({
  acts,
  press,
  itsRef,
  look,
}: {
  acts: readonly ToPress[]
  press: Does['press']
  itsRef: Ref<HTMLDivElement>
  /** `pills`: among others in the black shape. `beside`: something else there is what they most likely want, like Send. */ look:
    | string
    | undefined
}) => (
  <div
    ref={itsRef}
    className="signer-row"
    data-look={look}
    // With the way to all of it there's no room to type beside them.
    data-only={acts.some(({ is }) => is === 'all') || undefined}
  >
    {acts.map(({ is, says }, i) =>
      look === 'pills' ? (
        <button key={is} type="button" onClick={() => press(is)}>
          {says}
        </button>
      ) : (
        <Button key={is} look={i || look ? 'plain' : 'main'} onClick={() => press(is)}>
          {says}
        </Button>
      ),
    )}
  </div>
)
