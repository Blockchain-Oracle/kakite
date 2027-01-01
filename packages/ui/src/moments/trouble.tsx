// What goes wrong while you sign, and what can be done about it.
import { Reply } from '../parts/reply.tsx'
import { useEngine } from '../use/provider.tsx'

/** Waving is only good while it's you who starts it. */
export const WavesTooEasily = ({ leave }: { leave: () => void }) => {
  const engine = useEngine()
  return (
    <Reply
      more={
        <div className="gap">
          <button
            type="button"
            className="dark white"
            onClick={() => {
              engine.camera.change({ waves: false })
              leave()
            }}
          >
            Stop waiting
          </button>
          <button type="button" className="dark" onClick={leave}>
            Go on
          </button>
        </div>
      }
    >
      Three false starts today. Stop waiting for a wave?
    </Reply>
  )
}
