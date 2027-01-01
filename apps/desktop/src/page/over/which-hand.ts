// Which hand they sign with. It's asked once, after they've signed something, because Sign-Speak reads a left hand better when it knows.
import type { Line } from './shown.ts'
import type { Engine } from '@kakite/ui/engine/engine'

export const whichHand = (engine: Engine, next: () => void): Partial<Line> => ({
  acts: (['left', 'right'] as const).map((hand) => ({
    says: hand === 'left' ? 'Yes' : 'No',
    does: () => {
      engine.camera.change({ hand, asked: true })
      next()
    },
  })),
  stays: 'long',
  next: () => {
    engine.camera.change({ asked: true })
    next()
  },
})
