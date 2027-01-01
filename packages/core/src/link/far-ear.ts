// An ear for somebody who's somewhere else, when their own browser can't write down what they say.
import type { Ear, EarOptions, OpensEar } from '../hearing/ear.ts'
import { givesOf } from '../hearing/gives.ts'

export function earOn(track: MediaStreamTrack, opens: OpensEar, options: Omit<EarOptions, 'track' | 'gives'>): Ear {
  const sound = new MediaStream([track]),
    // A browser gives the sound of somebody else's track only once something plays it, and nobody has to hear it.
    plays = new Audio()
  plays.muted = true
  plays.srcObject = sound
  void plays.play().catch(() => {})
  const ear = opens({ ...options, track, gives: givesOf(sound) })
  return {
    ...ear,
    close() {
      ear.close()
      plays.srcObject = null
    },
  }
}
