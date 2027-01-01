// What Kakite made, pretended: three cards for Mom, one of them in blue, and a poster with its hour missing. Their pictures lie in `pictures/`, by the same names.
import type { MadeFile } from '@kakite/core/kept/file'
import type { Job, Step } from '@kakite/core/kept/job'

const A4 = { wide: 340, high: 440 },
  file = (id: string, name: string, more: Partial<MadeFile> = {}): MadeFile => ({
    id,
    n: 1,
    name,
    kind: 'pdf',
    size: 48_000,
    asked: 'Make a birthday card for my mom.',
    open: [],
    job: 'made',
    step: 'made',
    picture: A4,
    madeAt: '2026-12-30T17:48:00.000Z',
    ...more,
  })
const SALE = { asked: 'Make a poster for our garage sale on Saturday.', step: 'sale' }
export const THREE = ['flowers', 'cake', 'name'].map((id, i) => file(id, 'Mom’s card', { number: i + 1 })),
  /** They took the one with the cake. */
  CAKE = THREE.map((one) => (one.id === 'cake' ? { ...one, picked: true } : one)),
  BLUE = file('cake-blue', 'Mom’s card', { step: 'blue', before: 'cake' }),
  NO_HOUR = file('sale', 'Garage sale', { ...SALE, open: ['the time'] }),
  AT_TEN = file('sale-at-ten', 'Garage sale', { ...SALE, step: 'hour', before: 'sale' })

/** It's there, and what it says about it. */
export const made = (says: string, files: MadeFile[], answer = 'It’s done.'): Partial<Job> => {
  const step: Step = { id: files[0]!.step, says, stands: 'done', canUndo: true, files: files.map(({ id }) => id) }
  return { stands: 'done', steps: [step], says: answer }
}
/** Still at it. */
export const makes = (id: string, says: string): Partial<Job> => ({
  stands: 'going',
  steps: [{ id, says, stands: 'doing', looks: true, makes: 1, made: 0 }],
})
