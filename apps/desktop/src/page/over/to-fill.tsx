// An answer they picked, with something in it that nobody told Kakite. It goes into the box as soon as that's in, or left out.
import { AsksGap, WithGaps } from '@kakite/ui/moments/gaps'
import { Reply } from '@kakite/ui/parts/reply'

export const ToFill = ({
  to,
  words,
  gaps,
  put,
  others,
  done,
}: {
  to: string
  words: string
  gaps: string[]
  put: (words: string) => void
  others: (() => void) | undefined
  done: () => void
}) => (
  <Reply
    small={to ? `To ${to}. Not in the box yet` : 'Not in the box yet'}
    done={done}
    more={
      <AsksGap words={words} gaps={gaps} put={put} inShape isListening>
        {others && (
          <button type="button" className="dark" onClick={others}>
            The other answers
          </button>
        )}
      </AsksGap>
    }
  >
    <WithGaps words={words} gaps={gaps} />
  </Reply>
)
