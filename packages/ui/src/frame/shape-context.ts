// What a place can ask of the black shape, and what the shape gives to a place.
import { createContext, use, useEffect, type ReactNode } from 'react'
import type { ToWrite } from '@kakite/core/writing'
import type { Signed } from './signing.tsx'

/** What the box says here. Where it `finds`, your words look for something. Everywhere else they're kept and written out. */
export type Ask = { says: string; finds?: boolean }
/** Signing that's for something else, like one word that was read wrong. */
export type SignFor = { says: string; got: (words: string) => void }
export type Keep = (words: string, how?: { signed?: Signed | undefined; typed?: boolean; /** It was taken for something else. */ wants?: ToWrite['wants'] }) => Promise<void>
type Shape = { say: (answer: ReactNode) => void; ask: (ask: Ask) => void; sign: (what: SignFor) => void; keep: Keep }

export const USUAL: Ask = { says: 'Sign or type anything' }

export const ShapeContext = createContext<Shape>({ say: () => {}, ask: () => {}, sign: () => {}, keep: async () => {} })
export const useShape = () => use(ShapeContext)

export const WordsContext = createContext('')
/** What's in the box right now, for a place that searches while you type. */
export const useWords = () => use(WordsContext)

/** This place looks for things. It goes back to the usual when you leave. */
export function useFinds(says: string) {
  const { ask } = useShape()
  useEffect(() => { ask({ says, finds: true }); return () => ask(USUAL) }, [ask, says])
}
