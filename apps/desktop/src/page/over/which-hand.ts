// Which hand they sign with. It's asked once, after they've signed something, because Sign-Speak reads a left hand better when it knows.
import { setCamera } from '@kakite/ui/signing'
import type { Line } from './now.ts'

export const whichHand = (next: () => void): Partial<Line> => ({
  acts: (['left', 'right'] as const).map((hand) => ({
    says: hand === 'left' ? 'Yes' : 'No',
    does: () => {
      setCamera({ hand, asked: true })
      next()
    },
  })),
  stays: 'long',
  next: () => {
    setCamera({ asked: true })
    next()
  },
})
