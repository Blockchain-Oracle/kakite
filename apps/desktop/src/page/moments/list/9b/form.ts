// A page with many empty boxes. Kakite fills in what it knows, and what only they know gets a ring. Asked by itself (step 9b), or signed (step 10).
import type { Moment, Outside } from '../../moment.ts'
import { thing, type Facts } from '../../outside/facts.ts'
import { newPretendForm } from '../../outside/form.ts'
import { TOP } from '../../outside/mac.ts'

const KNOWS = [
  thing('text', '12 Harbor Street\nHalifax\nHX1 4QP', { name: 'my address' }, 900),
  thing('text', '07700 900 142', { name: 'phone number' }, 901),
]
type Then = (it: Outside, form: ReturnType<typeof newPretendForm>) => Promise<void> | void
function page(begins: Then, then?: Then, more: Partial<Facts> = {}): Moment {
  const form = newPretendForm()
  return {
    behind: { name: 'Chrome', says: [], form },
    facts: {
      things: KNOWS,
      mac: {
        here: () => ({ cursor: 'box', app: 'Chrome', target: 'the box “Name”' }),
        facts: () => ({ awake: true, shared: false, sounds: [], there: true }),
        presses: (name, with_) => form.presses(name, with_),
      },
      ...more,
    },
    async notch(it) {
      await begins(it, form)
      await then?.(it, form)
    },
  }
}
/** The second box isn't written any more. */
function tookOver(): Partial<Facts> {
  const form = newPretendForm()
  let wrote = 0
  return {
    mac: {
      here: () => ({ cursor: 'box', app: 'Chrome', target: 'the box “Name”' }),
      presses: (name, with_) =>
        name === 'act' && ++wrote > 1
          ? { is: 'stop', why: 'You took over, so I stopped there.' }
          : form.presses(name, with_),
    },
  }
}
const offer: Then = async (it) => {
    it.tell('offer', {
      id: 1,
      could: [{ kind: 'form', title: 'Get a library card', where: 'library.example.com' }],
      keys: ['⌥', 'Space'],
    })
    await it.sees('Shall I fill it in?')
  },
  signed: Then = async (it) => {
    it.tell('start', { cursor: 'box', app: 'Chrome', target: 'the box “Name”', top: TOP })
    await it.signs('Fill this in for me.')
  },
  yes: Then = async (it) => {
    await it.press('Yes')
    await it.sees('Two are yours.')
  },
  two: Then = (it) => it.sees('Two are yours.'),
  both: Then = async (it, form) => {
    await two(it, form)
    form.fills('Date of birth', '24/05/1991')
    await it.sees('One is yours.')
    form.fills('I’ve read the rules', 'on')
    await it.sees('Press “Get my card”?')
  }

export const FORM = {
  form: page(offer),
  'form-filled': page(offer, yes),
  'form-undid': page(offer, async (it, form) => {
    await yes(it, form)
    await it.press('Undo')
    await it.sees('It’s as it was.')
  }),
  'form-notnow': page(offer, (it) => it.press('Not now')),
  'form-off': page(offer, async (it) => {
    await it.press('Not now')
    await it.press('Never for forms')
  }),
} satisfies Record<string, Moment>
export const SIGNED_FORM = {
  form: page(signed, two),
  formone: page(signed, async (it, form) => {
    await two(it, form)
    form.fills('Date of birth', '24/05/1991')
    await it.sees('One is yours.')
  }),
  formlooks: page(signed, (it) => it.sees('Looking at the form'), {
    mac: {
      here: () => ({ cursor: 'box', app: 'Chrome', target: 'the box “Name”' }),
      presses: (name) => (name === 'begin' ? { app: 'Chrome', run: 'run' } : new Promise(() => {})),
    },
  }),
  formready: page(signed, both),
  // Their birthday, signed into its box. What was written stands there first, and then it says what’s left.
  formsigned: page(offer, async (it, form) => {
    await yes(it, form)
    it.tell('start', { cursor: 'box', app: 'Chrome', target: 'the box “Date of birth”', top: TOP })
    await it.signs('24 May 1991')
    form.fills('Date of birth', '24 May 1991')
    await it.sees('One is yours.')
  }),
  // They took their time. The line had gone, and the rings were still there.
  formlater: page(offer, async (it, form) => {
    await yes(it, form)
    await it.passes(70_000)
    await new Promise((later) => {
      setTimeout(later, 1_500)
    })
    form.fills('Date of birth', '24/05/1991')
    form.fills('I’ve read the rules', 'on')
    await it.sees('Press “Get my card”?')
  }),
  formpressed: page(signed, async (it, form) => {
    await both(it, form)
    await it.press('Get my card')
    await it.sees('On its way.')
  }),
  // There's none in front of them, and maybe it was meant as words.
  formnone: page(
    async (it, form) => {
      form.fills('Name', 'x')
      await signed(it, form)
    },
    (it) => it.sees('I don’t see a form here.'),
    {
      mac: {
        here: () => ({ cursor: 'box', app: 'Slack', target: 'the message box' }),
        presses: (name) =>
          name === 'begin'
            ? { app: 'Slack', run: 'run' }
            : { app: 'Slack', sees: { pieces: [{ words: 'Hi!' }], width: 1, height: 1 } },
      },
    },
  ),
  // They touched the mouse while it was at it.
  formtook: page(signed, (it) => it.sees('You took over, so I stopped there.'), tookOver()),
  formundo: page(signed, async (it, form) => {
    await two(it, form)
    await it.press('Undo')
    await it.sees('It’s as it was.')
  }),
} satisfies Record<string, Moment>
