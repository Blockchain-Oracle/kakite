// A letter goes to whoever it's for, through any app on this device. They press Send there, so Kakite never says that it was sent.
import type { Body, Change } from '@kakite/core/kept/thing'
import { useEffect, useRef, useState } from 'react'
import { giveSound } from '../data/answering.ts'
import { asWent } from '../data/making.ts'
import { device } from '../engine/device.ts'
import { giveOut, type Gave } from '../engine/give-out.ts'
import { dayOf, timeOf } from '@kakite/core/when'
import { useEngine } from '../use/provider.tsx'

type Went = NonNullable<Body<'note'>['went']>

/** "To Maya", or that it's a message when nobody was named. Nothing at all for a note to themselves. */
export const toWhom = ({ to }: Pick<Body<'note'>, 'to'>) =>
  to === undefined ? undefined : to ? `To ${to}` : 'A message'
const HOW = { given: 'Handed over', copied: 'Copied', typed: 'Typed in' } satisfies Record<Went['how'], string>
/** What Kakite knows about it, and no more than that. */
export const howItWent = ({ at, how }: Went) =>
  `${HOW[how]} ${dayOf(at) === 'Today' ? '' : `${dayOf(at)} `}at ${timeOf(at)}`

/** `put` saves what became of it. `gave`: they said "send" already, and this came of it. */
export function useSendOut(note: Change, put: (next: Change) => void, gave?: Gave) {
  const engine = useEngine()
  const [now, setNow] = useState<
    { words: string; is: 'perhaps' | 'press' | 'activate' | 'not in' | 'unseen' | 'saved' | 'heard' } | undefined
  >(gave === 'perhaps' || gave === 'press' ? { words: note.words, is: gave } : undefined)
  // Other words haven't been anywhere yet.
  const is = now?.words === note.words ? now.is : undefined,
    says = (what: NonNullable<typeof now>['is']) => setNow({ words: note.words, is: what })
  const went = (how: Went['how']) => {
    put(asWent(note, how))
    setNow(undefined)
  }
  const send = async () => {
    const what = await giveOut(note.words)
    // The sound went already, so there's only this left.
    if (is === 'heard' && (what === 'closed' || what === 'press')) return
    if (what === 'given') went('given')
    else if (what === 'closed') setNow(undefined)
    else says(what)
  }
  /** How they sound. The words go after it, because a name can come out badly. Not together: WhatsApp on an iPhone then takes the words, and drops the sound. */
  const sendVoice = async (sound: Blob) => {
    const what = await giveSound(sound)
    if (what === 'closed') setNow(undefined)
    else says(what === 'press' || what === 'saved' ? what : 'heard')
  }
  const latest = useRef<string>(undefined)
  useEffect(() => {
    latest.current = note.mark
    return () => {
      latest.current = undefined
    }
  }, [note.mark])
  const putIn = async () => {
    const current = engine.me.whileHere()
    const landed = await device()
      .putInBox?.(note.words)
      .catch(() => 'unseen' as const)
    if (!current() || latest.current !== note.mark) return
    if (landed === 'in') went('typed')
    else if (landed === 'undone') setNow(undefined)
    else says(landed === 'unseen' || landed === 'activate' ? landed : 'not in')
  }
  /** Only they can know. Until they say so, it still waits. */
  const asks =
    is === 'perhaps'
      ? { says: 'Did you send it?', yes: () => went('given') }
      : is === 'unseen'
        ? { says: 'I can’t see if it went in. Is it there?', yes: () => went('typed') }
        : undefined
  const placement =
    is === 'activate'
      ? 'Kakite wasn’t in front. Press “Put it in the box” again, then click where you type.'
      : is === 'not in'
        ? 'It didn’t go in. Try again and click inside a text box, or copy your words.'
        : undefined
  return {
    is,
    asks,
    placement,
    send,
    sendVoice,
    enough: () => says('perhaps'),
    went,
    putIn,
    notYet: () => setNow(undefined),
  }
}

/** On a Mac it can go straight into the box they were in, once Kakite may type there. */
export function useCanPutIn() {
  const [can, setCan] = useState(false)
  useEffect(() => {
    const { putInBox, types } = device()
    if (!putInBox || !types) return
    void types.now().then(setCan)
    return types.hear(setCan)
  }, [])
  return can
}
