// Our own server's routes for reading a letter to someone, as the two apps call them.
import { type Call, asJson, ask, send } from '../signing/ask'
import { type Letter, type LetterRequest, type WordRequest, letter, wordAnswer } from './contract'

/** One sentence, signed. It comes back when the film is ready, usually within ten seconds. */
export const filmOf = async (text: string, call: Call) => (await send('/api/reading/films', { ...call, ...asJson({ text }) })).blob()

export const meaningOf = async (what: WordRequest, call: Call = {}) => (await ask(wordAnswer, '/api/reading/word', { ...call, ...asJson(what) })).meaning

export const openLetter = (what: LetterRequest, call: Call = {}): Promise<Letter> => ask(letter, '/api/reading/letter', { ...call, ...asJson(what) })
