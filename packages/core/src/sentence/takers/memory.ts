// "Remember", "forget", "how did you know": what a sentence says about memory all by itself.
import { calledAs, toldToKeep } from '../../memory.ts'
import type { Taker } from '../here.ts'

export const memory: Taker = ({ words }, { zone, at, knows, card, made, running }) => {
  const told = toldToKeep(words, {
    zone,
    now: new Date(at),
    isAbout: Boolean(card ?? made ?? running[0]),
    knows: (called) => knows.includes(calledAs(called)),
  })
  return told && (told.is === 'secret' ? { is: 'refused' } : { is: 'memory', told })
}
