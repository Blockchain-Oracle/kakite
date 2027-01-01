// Kakite never got what you said. Your words lie in the Library until it has.
import type { Fault } from '@kakite/core/faults'
import { Reply } from '../parts/reply.tsx'
import { Own } from './sign-it.tsx'

export function NotHeard({
  words,
  why,
  close,
  again,
}: {
  words: string
  why: Fault
  close: () => void
  again: () => void
}) {
  return (
    <Reply
      small={words}
      done={close}
      more={
        <>
          <p className="fine">I kept your words.</p>
          {why.again && (
            <div className="gap">
              <button type="button" className="dark white" onClick={again}>
                Try again
              </button>
            </div>
          )}
        </>
      }
    >
      <Own>{why.says}</Own>
    </Reply>
  )
}
