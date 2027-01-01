// The way most moments begin: they turn their camera on over another app, sign one sentence, and look at what comes of it.
import type { Moment, Outside } from '../moment.ts'
import type { Facts } from './facts.ts'
import { TOP } from './mac.ts'

export const look = (
  facts: Partial<Facts>,
  sees: string,
  after: ((it: Outside) => Promise<void>) | undefined,
  says: string,
): Moment => ({
  facts,
  async notch(it) {
    if (document.documentElement.dataset.over === undefined) await it.press('Sign')
    else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
    await it.signs(says)
    await it.sees(sees)
    await after?.(it)
  },
})
