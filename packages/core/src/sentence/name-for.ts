// Can this be the name of something they teach it? Only what means nothing yet: "Stop", "Yes" and "Help me" always have to stay what they are.
import type { Here } from './here.ts'
import { path } from './path.ts'

/** Everything that could take it lies there, so that nothing is overlooked. */
export const canBeName = (name: string, here: Here) =>
  path(
    { words: name, to: 'kakite' },
    {
      ...here,
      now: { ...here.now, front: { app: 'Kakite', box: 'none' }, password: false },
      running: [
        { id: 'signer', is: 'signer', at: here.at, can: ['stop', 'again', 'slower', 'back'] },
        { id: 'job', is: 'job', at: here.at, can: ['stop', 'undo', 'tell'] },
      ],
      question: { id: 'question', wants: 'yes' },
      card: { id: 'card', to: [] },
      box: { isOurs: true },
      made: { id: 'text' },
      file: undefined,
      finds: undefined,
      taught: [],
    },
  ).is === 'ai'
