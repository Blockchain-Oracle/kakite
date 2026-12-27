import type { Line } from '@app/core/memory/contract'
import type { Planned, WaitingLetter } from '@app/core/waiting/contract'
import type { Morning } from '@app/ui/hooks/use-morning'

const at = Date.UTC(2026, 11, 28, 8)
const SAM: WaitingLetter = { id: '1', who: 'Sam', says: 'Sam wants to move Thursday’s visit to Friday at 3.', wants: 'Sam needs a yes or no.', at }
const ADA: WaitingLetter = { id: '2', who: 'Ada', says: 'Ada sent the photos from Sunday.', wants: null, at }
const LEE: WaitingLetter = { id: '3', who: 'Lee', says: 'Lee says thank you for the keys.', wants: null, at }
const MAY: WaitingLetter = { id: '4', who: 'May', says: 'May asks which cake you want for the party, and how many people are coming on Saturday evening.', wants: 'May needs both before Wednesday.', at }
const day = '2026-12-28'
const DENTIST: Planned = { id: 'd', title: 'Dentist', day, time: '15:00', until: '15:45', place: 'Main Street 4', isOthers: false }
const MANY: Planned[] = [{ id: 'a', title: 'Trip to Lisbon', day, isOthers: false }, { id: 'b', title: 'Call with the landlord about the kitchen', day, time: '10:30', isOthers: false }, DENTIST, { id: 'c', title: 'Dinner', day, time: '19:00', isOthers: false }, { id: 'e', title: 'Film night', day, time: '21:00', isOthers: false }]
const DRAWINGS: Line = { id: 'p1', kind: 'promise', text: 'Send Sam the drawings', who: ['Sam'], said: 'you', by: 'you', at, from: 't', day: '2099-01-01' }
const mail = (letters: WaitingLetter[]) => ({ letters, at, isLooking: false, look: () => Promise.resolve() })

/** What a morning can be, for the photos. */
export const MORNINGS: Record<string, Morning> = {
  'due-one': { letters: mail([SAM, ADA, LEE]), planned: [DENTIST], promises: [DRAWINGS] },
  'due-two': { letters: mail([SAM, MAY, ADA]), planned: [], promises: [] },
  'due-mail': { letters: mail([SAM]), planned: [], promises: [] },
  'due-day': { planned: MANY, promises: [] },
  'due-promise': { planned: [], promises: [DRAWINGS] },
}
