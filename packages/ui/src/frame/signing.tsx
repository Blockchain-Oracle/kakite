// You sign, and Kakite watches. It hands over your words, and knows nothing about what's done with them. The parts are in signing/.
import { inLocalPractice } from '@kakite/core/signing/camera'
import { getHandFinder } from '@kakite/core/signing/hands'
import { useEffect, useState } from 'react'
import { isUsedUp } from '../engine/signing.ts'
import { useSecondsLeft } from '../use/signing.ts'
import { useCamera } from '../use/camera.ts'
import { Reply } from '../parts/reply.tsx'
import { NoYet, UsedUp } from './signing/before.tsx'
import { Watching, type SigningProps } from './signing/watching.tsx'

export function Signing(props: SigningProps) {
  const { yes } = useCamera()
  const left = useSecondsLeft()
  const [turns, setTurns] = useState(0)
  // It's big the first time, so it starts on its way while they're still reading or saying yes.
  useEffect(() => {
    void getHandFinder()
  }, [])
  if (inLocalPractice())
    return (
      <Reply
        done={props.close}
        more={
          <button type="button" className="dark white" onClick={props.type}>
            Type instead
          </button>
        }
      >
        The camera is off for local practice.
      </Reply>
    )
  if (!yes) return <NoYet type={props.type} close={props.close} />
  if (isUsedUp(left)) return <UsedUp until={left?.until} type={props.type} close={props.close} />
  return <Watching key={turns} {...props} again={() => setTurns(turns + 1)} />
}
