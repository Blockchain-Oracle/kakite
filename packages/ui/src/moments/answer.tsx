// One big sentence, and at most one thing to press.
import { canOpen } from '@kakite/core/apps/can-open'
import { whomToCall, type Danger } from '@kakite/core/help/danger'
import type { Job } from '@kakite/core/kept/job'
import { use, type ReactNode } from 'react'
import { device } from '../engine/device.ts'
import { AnswerOnPaper } from '../frame/desk.tsx'
import { useShape } from '../frame/shape-context.ts'
import { usePasses } from '../use/passes.ts'
import { SignIt } from './sign-it.tsx'

/** Long enough to find their phone and look again. */
const STANDS_MS = 20_000

const Big = ({ says, isUrgent, children }: { says: string; isUrgent?: boolean; children?: ReactNode }) => (
  <div className="reply job does says-big" role={isUrgent ? 'alert' : undefined}>
    <h2 dir="auto">{says}</h2>
    {children && <div className="gap">{children}</div>}
  </div>
)

/** "Call an ambulance." It comes at once, without the internet and without a question. */
export function WhomToCall({ danger, done }: { danger: Danger; done: () => void }) {
  usePasses(use(AnswerOnPaper) ? undefined : STANDS_MS, done)
  return <Big isUrgent says={whomToCall(danger)} />
}

/** "I can't order a taxi. I can open Uber." */
export const itCanOpen = (job: Job) =>
  job.stands === 'done' && !job.steps.some(({ looks }) => !looks)
    ? canOpen(
        job.says,
        job.links?.map(({ to }) => to),
      )
    : undefined
export function CanOpen({ says, its }: { says: string; its: NonNullable<ReturnType<typeof itCanOpen>> }) {
  const { keep } = useShape(),
    opens = `Open ${its.name}`
  return (
    <Big says={says}>
      {its.page ? (
        <a className="dark white" href={its.page} target="_blank" rel="noreferrer">
          {opens}
        </a>
      ) : (
        // An app on this computer is opened by the same rule as the signed words.
        device().does && (
          <button type="button" className="dark white" onClick={() => void keep(opens, { typed: true })}>
            {opens}
          </button>
        )
      )}
      <SignIt byRequest words={says} />
    </Big>
  )
}
