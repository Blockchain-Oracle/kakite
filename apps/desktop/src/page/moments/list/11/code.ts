// “What’s the code Google sent me?”: it’s for their own eyes, so there’s only the way to where it came.
import type { Moments } from '../../moment.ts'
import { OUTSIDE } from '../../outside/days.ts'
import { app, type Facts } from '../../outside/facts.ts'
import { look } from '../../outside/look.ts'

const SAYS = 'What’s the code Google sent me?',
  TELLS = 'Look at it yourself'
const GMAIL = app('Gmail', 'gmail'),
  OUTLOOK = app('Outlook', 'outlook')
const asked = (facts: Partial<Facts>, says = SAYS) => look({ mac: OUTSIDE, ...facts }, TELLS, undefined, says)

export default {
  code: asked({ apps: [GMAIL] }),
  codetwo: asked({ apps: [GMAIL, OUTLOOK] }),
  codenone: asked({ apps: [] }),
  codetexts: asked({ apps: [GMAIL] }, 'What’s the code they texted me?'),
} satisfies Moments
