// What a place can ask of the black shape, and what the shape gives to a place.
import { createContext, use, useCallback, useEffect, useRef, type ReactNode } from 'react'
import { SIGN_TO_SEND } from '@kakite/core/cards/card'
import type { AppExample } from '@kakite/core/kept/job'
import type { Talk } from '@kakite/core/talk/talk'
import type { ToWrite } from '@kakite/core/asking/writing'
import type { Signed } from '../engine/signed.ts'
import { useEngine } from '../use/provider.tsx'

/** What the box says here. Where it `finds`, your words look for something. Everywhere else they're kept and written out. */
export type Ask = {
  says: string
  finds?: boolean
  /** Even a wave or a hands-free continuation belongs to this field. */ literal?: boolean
  search?: SignFor
}
/** Signing that's for something else, like one word that was read wrong. */
export type SignFor = {
  field?: { current: HTMLInputElement | HTMLTextAreaElement | null }
  continuesDraft?: boolean
  finds?: boolean
  command?: (words: string) => boolean
  says?: ReactNode
  typeInstead?: () => void
  got: (words: string) => void
}
export type Keep = (
  words: string,
  how?: {
    signed?: Signed | undefined
    typed?: boolean
    /** An example starts its own request. */ example?: true | AppExample
    /** It was taken for something else. */ wants?: ToWrite['wants']
    /** They said it's no emergency. */ isSafe?: boolean
    /** The writing sheet can take this back if saving fails. */ recover?: () => void
    /** Tried again: what the job was called the first time. */ as?: string | undefined
  },
) => Promise<void>
/** What's open in front of them and waits for a yes. "Send", signed or typed, is for this one, and so is "shorter". */
export type InFront = {
  /** `hold`: they've begun to sign or type while it counts, so it waits for what they have to say. What it gives back is said, and `undefined` means it isn't for this one. */
  said: (what: 'send' | 'back' | 'drop' | 'hold') => string | undefined
  /** "Yes, that's fine" isn't a yes that sends. It says there what is. */
  nods?: (isSigned: boolean) => void
  /** For what really leaves by a yes: exactly what they're looking at. */
  seen?: string
  /** Choices are bound to the exact outgoing message, including a sent receipt. */
  choose?: (words: string, signed?: Signed) => boolean
  /** The part of it that "send" is a yes to, and nothing newer. Signed, it's read twice. A calendar or a bin isn't sent, so those aren't in here. */
  sends?: string
  /** One callback per sentence, even when several live transcripts overlap. */
  hands?: () => (words?: string) => void
  confirm?: (what: 'send' | 'drop', signed: Pick<Signed, 'makeSure'>) => void
  automatic?: (id: string, check?: () => Promise<boolean>) => boolean
  /** It's gone out. Only the exact words are about it then, and any other sentence is one of its own. */
  over?: boolean
  /** It's on its way out right now, and "stop" is for that before anything else. */
  counts?: boolean
  /** Something they asked for, opened. What they say next can be about it. */
  job?: string
  /** This page is the talk about it, so everything they say here is for that. */
  talks?: boolean
  /** Something Kakite made for them, on its own page. "Make it blue" is about that. */
  file?: { id: string; asked: string; name: string }
  /** Something of theirs to read, on its own page, like a kept talk. What they ask here goes along with it. */
  reads?:
    | { name: string; words: () => string }
    | /** They haven't said yet if it's kept. So its words stay here, and only that is known. */ 'not-kept'
  /** A question of this page, and the words that answer it. Signed, they're read twice before anything happens: without its "don't" a no is a yes. */
  asks?: {
    isStill: () => boolean
    answers: readonly {
      is: string
      press: string
      hears: (words: string) => boolean
      does: () => void
      /** Read wrong, nothing is lost: it's seen at once, and can be taken back. So nobody waits for a second reading. */
      isLight?: boolean
    }[]
  }
  /** What only this page understands, such as "the second one". What it gives back is said, and `undefined` means it isn't for this one. */
  heard?: (words: string) => string | undefined
  /** The names of what they can pick from here, so they're there to see while they sign which one. */
  which?: string[]
  /** A letter of theirs that waits for a name. */
  letter?: string
  /** For a card. A note is found by itself, as the last one they had open. */
  card?: { id: string; words: string; change: (words: string) => Promise<unknown> }
}
type Shape = {
  signingEditor?: boolean
  /** A short-lived editor takes signed input without replacing the underlying page’s search or draft. */ editing?: (
    field: SignFor | undefined,
  ) => void
  /** Gives back what takes it away again. */ inFront: (what: InFront) => () => void
  /** What the box says meanwhile, unless this place looks for things. */ hint: (
    says: string | undefined,
    isFirst?: boolean,
  ) => void
  say: (answer: ReactNode) => void
  ask: (ask: Ask) => void
  sign: (what: SignFor) => void
  keep: Keep
  /** The black shape shows this job. It gives back what says that it doesn't any more. */ inView: (
    job: string,
  ) => () => void
  /** Two people talk. As long as that goes on, what's signed and typed here is said to them. */ talks: (
    talk: Talk | undefined,
  ) => void
}

export const USUAL: Ask = { says: 'Sign or type anything' }

export const ShapeContext = createContext<Shape>({
  inFront: () => () => {},
  hint: () => {},
  say: () => {},
  ask: () => {},
  sign: () => {},
  keep: async () => {},
  inView: () => () => {},
  talks: () => {},
})
export const useShape = () => use(ShapeContext)

/** What's inside something in front of them belongs to that, and never takes its place. */
export const PartOf = createContext<Shape['inFront'] | undefined>(undefined)

/** For as long as it's open. It's put there anew each time, so it always knows the newest words. */
export function useInFront(what: InFront | undefined) {
  const { inFront } = useShape(),
    put = use(PartOf) ?? inFront
  useEffect(() => (what ? put(what) : undefined))
}

/** For something with buttons of its own in it, like a letter with “Yours” and “Shorter”. `put` goes into `PartOf` around them, and `press` presses the one they signed. */
export function useParts() {
  const parts = useRef(new Set<InFront>())
  const put = useCallback((part: InFront) => {
    const all = parts.current
    all.add(part)
    return () => void all.delete(part)
  }, [])
  const press = useCallback((words: string) => {
    const signed = [...parts.current].flatMap(({ asks }) => asks?.answers ?? []).find(({ hears }) => hears(words))
    signed?.does()
    return Boolean(signed)
  }, [])
  return { put, press }
}

/** What the box says for as long as this is open. `isFirst`: also when there's a picture, because it's what they're asked right now. */
export function useHint(says: string | undefined, isFirst = false) {
  const { hint } = useShape()
  useEffect(() => {
    if (!says) return
    hint(says, isFirst)
    return () => hint(undefined)
  }, [hint, says, isFirst])
}
/** For as long as something waits in front of them that “send” lets go: the box shows that sign, and whoever else comes into the picture hears that it isn't theirs to send. */
export function useSaysHow(isOn: boolean) {
  const { first } = useEngine()
  useHint(isOn ? SIGN_TO_SEND : undefined)
  useEffect(() => {
    if (!isOn) return
    first.put({ toSend: true })
    return () => first.put({ toSend: false })
  }, [first, isOn])
}
