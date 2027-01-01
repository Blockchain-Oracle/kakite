// “When can I have lunch with Maya next week?”: three days that are free, and the question to her.
import { Fault } from '@kakite/core/faults'
import type { Moments } from '../../moment.ts'
import { OUTSIDE } from '../../outside/days.ts'
import { look } from '../../outside/look.ts'
import { AWAY, finds, MAYA_IS, NEXT_WEEK, ONLY_FRIDAY } from '../../outside/times.ts'

const LUNCH = 'When can I have lunch with Maya next week?',
  THREE = 'You’re free then',
  week = () => finds(() => ({ events: NEXT_WEEK })),
  /** The card is there, and not only its words. */ WAITS = 'maya@example.com'
export default {
  when: look(week(), THREE, undefined, LUNCH),
  whenlooks: look(week(), 'Looking in Google Calendar', undefined, LUNCH),
  whenone: look(
    week(),
    THREE,
    async (it) => {
      await it.press('Tuesday at one')
      await it.sees(WAITS)
    },
    LUNCH,
  ),
  whensecond: look(
    week(),
    THREE,
    async (it) => {
      await it.signs('The second one.')
      await it.sees(WAITS)
    },
    LUNCH,
  ),
  whenall: look(
    week(),
    THREE,
    async (it) => {
      await it.press('Let Maya choose')
      await it.sees(WAITS)
    },
    LUNCH,
  ),
  whenother: look(
    week(),
    THREE,
    async (it) => {
      await it.press('Tuesday at one')
      await it.sees(WAITS)
      await it.signs('No, Friday.')
      await it.sees('Friday')
      await it.sees(WAITS)
    },
    LUNCH,
  ),
  whenbin: look(
    week(),
    THREE,
    async (it) => {
      await it.press('Tuesday at one')
      await it.sees(WAITS)
      await it.press('Throw it away')
      await it.sees('Thrown away')
    },
    LUNCH,
  ),
  whensends: look(
    week(),
    THREE,
    async (it) => {
      await it.press('Tuesday at one')
      await it.sees(WAITS)
      await it.press('Send')
    },
    LUNCH,
  ),
  whensent: look(
    week(),
    THREE,
    async (it) => {
      await it.press('Tuesday at one')
      await it.sees(WAITS)
      await it.press('Send')
      await it.sees('Sent')
    },
    LUNCH,
  ),
  whenthen: look(
    week(),
    THREE,
    async (it) => {
      await it.signs('And the week after next?')
      await it.sees('Monday')
    },
    LUNCH,
  ),
  whenfriday: look(
    finds(() => ({ events: ONLY_FRIDAY })),
    THREE,
    undefined,
    LUNCH,
  ),
  whennone: look(
    finds(() => ({ events: AWAY })),
    'You have no time for lunch next week.',
    undefined,
    LUNCH,
  ),
  whenpartly: look(
    finds(() => ({ events: NEXT_WEEK, partial: true })),
    'I see nothing then',
    undefined,
    LUNCH,
  ),
  whensilent: look(
    finds(() => new Fault('apps-down')),
    'doesn’t answer',
    undefined,
    LUNCH,
  ),
  whennocal: look({ apps: [], things: [MAYA_IS()], mac: OUTSIDE }, 'I can’t read your calendar yet.', undefined, LUNCH),
  whendad: look(
    finds(() => ({ events: NEXT_WEEK }), { things: [MAYA_IS('Dad', 'Michael Obi')] }),
    THREE,
    undefined,
    'When can I call Dad next week?',
  ),
} satisfies Moments
