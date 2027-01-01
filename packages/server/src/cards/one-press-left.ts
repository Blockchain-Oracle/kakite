// Something was got ready in the window of another app, and only the last press is left. What the card says then, and what the brain hears about it.
import type { Holds } from '@kakite/core/deeds/pressing'
import { calledAs } from '@kakite/core/memory/who'
import { NOT_AN_ORDER } from '../agent/what-comes-along.ts'
import type { Change, Row } from '../kept/jobs.ts'
import { isOwnName } from '../memory.ts'
import { cardHere } from './here.ts'
import type { NewCard } from './row.ts'

export function onePressLeft(
  row: Row,
  holds: Holds,
  call: string,
): { card: NewCard; after: (card: string) => Pick<Change, 'readOthers' | 'steps' | 'heard'> } {
  const { does, with: its = {} } = row.shows.wants ?? {},
    isMessage = does === 'write_there',
    called = isMessage ? String(its.to) : undefined,
    asked = called ? [called] : Array.isArray(its.find) ? its.find.map(String) : [],
    card = cardHere(holds, { device: row.from.device, asked }),
    [reader] = card.to
  return {
    card: {
      ...card,
      group: row.id,
      // "Dad" stands big, and who that is there stands under it.
      ...(called && reader && !isOwnName(called, reader.name) && { to: [{ ...reader, called: calledAs(called) }] }),
      ...(isMessage && typeof its.about === 'string' && { about: its.about }),
    },
    after: (id) => ({
      readOthers: true,
      steps: row.steps.map((step) => (step.id === call ? { ...step, stands: 'waits', card: id } : step)),
      heard: [
        ...row.heard,
        {
          type: 'function_call_output',
          call_id: call,
          output: JSON.stringify({
            waiting_for_their_yes: true,
            ready: [holds.app, holds.to].filter(Boolean).join(', '),
            note: `It has NOT happened. They see it on a card. ${NOT_AN_ORDER}.`,
          }),
        },
      ],
    }),
  }
}
