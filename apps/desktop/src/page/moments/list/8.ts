// Somebody asks you something, and what you need for your answer.
import type { Moments } from '../moment.ts'
import { TOP } from '../outside/mac.ts'

export default {
  nogmail: {
    facts: { apps: [] },
    async notch(it) {
      if (document.documentElement.dataset.over === undefined) await it.press('Sign')
      else it.tell('start', { cursor: 'nowhere', app: 'Slack', target: 'Slack', top: TOP })
      await it.signs('Check my Gmail.')
      await it.sees('I can’t read')
    },
  },
} satisfies Moments
