// Which hand somebody signs with. Signs with two hands say nothing about it, so only a hand that's up by itself counts.
import { LEADS } from './numbers.ts'
import { areUp, type Look, type Side } from './watching.ts'

/** `turned` when the picture was turned round: then their left hand looks like a right one. */
export function watchWhich(turned: boolean) {
  const alone = { left: 0, right: 0 }
  return {
    look({ hands, whose = [] }: Look) {
      const up = whose.filter((_, i) => areUp([hands[i]!]))
      if (up.length === 1) alone[(up[0] === 'left') === turned ? 'right' : 'left']++
    },
    leads(): Side | undefined {
      const { left, right } = alone,
        side = left > right ? 'left' : 'right'
      return left + right >= LEADS.looks && alone[side] / (left + right) >= LEADS.share ? side : undefined
    },
  }
}
