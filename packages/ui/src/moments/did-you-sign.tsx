// A yes or a no that was signed is read a second time, because without its "don't" a no is a yes. Meanwhile they can press it.
import { Reply } from '../parts/reply.tsx'

export const DidYouSign = ({
  words,
  is,
  press,
  isLooking,
  yes,
  no,
  keep,
  close,
}: {
  words: string
  is: string
  press: string
  /** The second reading is still going on. */ isLooking: boolean
  yes: () => void
  no: () => void
  /** It may have been a sentence of its own. */ keep: (() => void) | undefined
  close: () => void
}) => (
  <Reply
    small={words}
    done={close}
    more={
      <>
        {isLooking && <p className="fine">I’m making sure. About 15 seconds.</p>}
        <div className="gap">
          <button type="button" className="dark white" onClick={yes}>
            {press}
          </button>
          <button type="button" className="dark" onClick={no}>
            No
          </button>
          {keep && (
            <button type="button" className="dark" onClick={keep}>
              Keep these words
            </button>
          )}
        </div>
      </>
    }
  >
    Did you sign “{is}”?
  </Reply>
)
