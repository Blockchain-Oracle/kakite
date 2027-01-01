// “Tell me when the landlord writes.”, and then the landlord has written.
import { Fault } from '@kakite/core/faults'
import type { Inbox, Thread } from '@kakite/core/inbox/thread'
import type { Thing } from '@kakite/core/kept/thing'
import type { Moment, Moments } from '../../moment.ts'
import { OUTSIDE } from '../../outside/days.ts'
import { ago, app, thing, type Facts } from '../../outside/facts.ts'
import { GMAIL, inbox } from '../../outside/inbox.ts'
import { look } from '../../outside/look.ts'

const SLACK = app('Slack', 'slack'),
  ADDRESS = 'rent@example.com',
  place = (its: object) => ({ app: 'Gmail', key: 'gmail', times: 4, last: ago(3_000), ...its }),
  person = (words: string, its: object) =>
    thing('person', words, { at: [place(its)], from: { at: ago(4_000), by: 'sent' } }, 4_000),
  LANDLORD = person('Your landlord', { address: ADDRESS }),
  DAD = person('Dad', { app: 'WhatsApp', key: 'whatsapp', called: 'Papa' }),
  LETTER: Thread = {
    id: 'rent',
    at: GMAIL.id,
    app: 'gmail',
    about: 'The heating',
    isNew: true,
    said: [
      {
        id: 'rent-1',
        by: { name: 'Mr. Ode', address: ADDRESS },
        at: ago(4),
        words: 'Somebody comes on Thursday at nine to look at the heating. Will you be at home?',
      },
    ],
  }
const waited = (its: object = {}, minutes = 60 * 26): Thing =>
    thing('lookout', LANDLORD.words, { who: LANDLORD.id, since: ago(minutes), ...its }, minutes),
  CAME = { came: { at: GMAIL.id, thread: 'rent', last: 'rent-1', when: ago(4) } },
  opens = (answer: () => Inbox | Fault, more: Partial<Facts> = {}) =>
    inbox(answer, { things: [LANDLORD, waited(CAME)], ...more }),
  there = () => ({ threads: [LETTER] })

const WROTE = 'Your landlord wrote.'
const wrote = (facts: Partial<Facts>, sees?: string): Moment => ({
  facts: { mac: { facts: () => ({ awake: true, shared: false, sounds: [], there: true }) }, ...facts },
  async notch(it) {
    await it.sees(WROTE)
    if (!sees) return
    await it.press('Sign it to me')
    await it.sees(sees)
  },
})
const asked = (says: string, sees: string, facts: Partial<Facts> = {}) =>
  look({ apps: [GMAIL, SLACK], things: [LANDLORD, DAD], mac: OUTSIDE, ...facts }, sees, undefined, says)
const inLibrary = (...things: Thing[]): Moment => ({
  path: '/library',
  facts: opens(there, { things: [LANDLORD, ...things] }),
  async window(it) {
    await it.press('Coming up')
    await it.sees('Your landlord')
  },
})

export const LOOKOUT = {
  landlord: wrote(opens(there)),
  landlordsigns: wrote(opens(there), 'The heating'),
  landlordsilent: wrote(
    opens(() => new Fault('apps-down')),
    'doesn’t answer',
  ),
  landlordgone: wrote(
    opens(() => ({ threads: [] })),
    'isn’t there any more',
  ),
  landlordasked: asked('Tell me when the landlord writes.', 'I’ll tell you when your landlord writes.'),
  landlordevery: asked('Tell me every time the landlord writes.', 'I’ll tell you every time'),
  landlordstop: asked('Stop telling me when the landlord writes.', 'I won’t tell you', {
    things: [LANDLORD, waited()],
  }),
  landlordnomail: asked('Tell me when the landlord writes.', 'I can’t read your email yet', { apps: [] }),
  landlorddad: asked('Tell me when Dad writes.', 'I can’t look into WhatsApp'),
  landlordwaits: inLibrary(waited()),
  landlordlies: inLibrary(waited({ ...CAME, seen: 'rent-1' })),
} satisfies Moments
