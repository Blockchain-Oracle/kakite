// Your words go into the box you were in: what the Mac says about it, and the one thing there still is to say then.
// What happens over the screen: the key, your words, and where they end up.
import { FAULTS, type Fault, type FaultCode } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { nextOf, shortly } from '@kakite/core/kept/thing'
import { asWent, bringBack, isDraft, type Made } from '@kakite/ui/data/making'
import type { Signed } from '@kakite/ui/engine/signed'
import { useEngine } from '@kakite/ui/use/provider'
import { useSigns } from '@kakite/ui/use/signer'
import { useSave } from '@kakite/ui/use/things'
import { useEffect, useRef } from 'react'
import type { Goes } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { useInsertions } from './insertions.tsx'
import type { Take } from './take-how.ts'
import { IN_SHORT, inEnglish } from './under.ts'
import type { Shape } from './use-shape.ts'
import { whichHand } from './which-hand.ts'

export function usePut({
  shape,
  quiet,
  signs,
  take,
}: {
  shape: Shape
  quiet: boolean
  signs: ReturnType<typeof useSigns>
  take: Take
}) {
  const {
    roundRef,
    sessionRef,
    foldCamera,
    copiedRef,
    whenOffRef,
    appRef,
    doneWith,
    show,
    away,
    next,
    line,
    meanwhile,
    password,
    signIn,
    stay,
    orders,
  } = shape
  const engine = useEngine()
  const save = useSave()
  const letMe = async (words: string, goOn?: () => void) => {
    const asks = await mac.ask('letMe')
    show({ is: 'letMe', words, asks, ...(goOn && { goOn }) })
  }

  /** `old` is what they take the place of. `after` is what there still is to say about them, once they're in. */
  const lastInRef = useRef<{ words: string; at: number }>(undefined)
  const inserted = useInsertions(quiet, {
    say: (message) => line(message),
    sign: (words) => {
      stay()
      void signs.signTo(words, { isPressed: true })
    },
    repeat: (words, target) => put(words, { target, goes: 'here' }),
    corrected: (words) => {
      lastInRef.current = words ? { words, at: Date.now() } : undefined
    },
  })
  useEffect(() => {
    whenOffRef.current = inserted.clear
  }, [inserted.clear, whenOffRef])
  const put = async (
    words: string,
    {
      goes = 'there',
      old,
      of,
      after,
      target,
      signed,
    }: {
      signed?: Signed | undefined
      target?: string | undefined
      goes?: Goes
      old?: string | undefined
      of?: Made | undefined
      after?: (() => void) | undefined
    } = {},
  ): Promise<void> => {
    const mine = roundRef.current,
      isHere = engine.me.whileHere(),
      isInstead = goes === 'selected' || goes === 'ours' || goes === 'these'
    const name = appRef.current
    const insertion = target && !isInstead ? inserted.prepare(words, signed) : undefined
    const result = await mac.ask('put', words, goes, old, target, insertion?.request).catch(() => 'unseen' as const)
    const confirmed = result === 'in' || result === 'behind'
    const landed = !confirmed ? result : insertion && !(await insertion.confirm()) ? 'unseen' : 'in'
    // Whoever is here by now may be somebody else.
    const letter = of && isDraft(of.note) ? of : undefined,
      went = () => {
        if (letter && isHere()) {
          letter.note = asWent(letter.note, 'typed')
          void save(letter.note).catch(() => {})
        }
      }
    if (isHere() && landed === 'in') lastInRef.current = { words, at: Date.now() }
    if (landed === 'in') went()
    if (mine !== roundRef.current) return
    if (landed === 'in') {
      copiedRef.current = ''
      doneWith()
      if (result === 'behind')
        return line(name ? `In ${name}.` : 'In the other window.', { mark: 'done', next: after ?? next })
      if (insertion && sessionRef.current) foldCamera()
      return (after ?? next)()
    }
    if (landed === 'cancelled') return
    if (landed === 'password') return password()
    if (landed === 'nowhere' || landed === 'elsewhere') {
      // Only words begun outside any box follow a later click. A changed
      // destination always needs a deliberate “Put it here”.
      if (!isInstead && target && sessionRef.current) {
        if (landed === 'nowhere') {
          words = [copiedRef.current, words].filter(Boolean).join('\n')
          copiedRef.current = words
        } else copiedRef.current = ''
        const copiedIt = await mac.ask('copy', words).then(
          () => true,
          () => false,
        )
        if (mine !== roundRef.current) return
        return void show({ is: 'waits', words, why: landed, copied: copiedIt, old, of, after })
      }
      return void show({ is: 'waits', words, why: isInstead ? 'changed' : landed, old, of, after })
    }
    if (landed === 'notAllowed')
      return line('Copied. I may not type here yet', {
        acts: [{ says: 'Let me', does: () => void letMe(words) }],
        stays: 'long',
        next: away,
      })
    if (landed === 'unseen')
      return line('I can’t see if it went in', {
        acts: [
          ...(letter
            ? [
                {
                  says: 'It’s there',
                  does: () => {
                    went()
                    line('Good', { mark: 'done' })
                  },
                },
              ]
            : []),
          {
            says: 'Copy it',
            does: () => {
              void mac.ask('copy', words)
              line('Copied', { mark: 'done' })
            },
          },
        ],
        stays: 'long',
      })
    line('It didn’t go in. Press ⌘ and V', { stays: 'long' })
  }

  /** A saved text isn't a note, and can still be the last thing that went in. */
  const theirLast = (note: { words: string; madeAt: string } | undefined) =>
    lastInRef.current && (!note || lastInRef.current.at >= Date.parse(note.madeAt))
      ? lastInRef.current.words
      : note?.words
  const again = async (target?: string) => {
    const last = lastInRef.current?.words
    if (last && target) await put(last, { target })
    else if (last) line('Click where you type and try again.')
    else line('There’s nothing to type again yet')
  }

  /** One thing at the most. The rest is in the Library. */
  function leftToSay({ written, why }: Made, kept: Person | Fault | undefined, signed: boolean) {
    if (kept instanceof Error) {
      if (kept.code === 'sign-in-first') return signIn('Sign in to keep going')
    } else if (kept?.guest && kept.worked === FREE_BEFORE_SIGN_IN) return signIn('Sign in, and I’ll keep them for you')
    if (why) return () => line(`That’s just as you ${signed ? 'signed' : 'typed'} it`)
    const { look: [look] = [], left = [], language, tried } = written ?? {},
      says = look ? `Is “${look}” right?` : left.length ? `I left out: ${left.join(', ')}` : ''
    if (tried) return () => orders()
    if (says || language)
      return () => {
        const all = [says, written && inEnglish(written)].filter(Boolean).join(' ')
        if (all) meanwhile(all, { stays: 'long' })
        else next()
      }
    if (signed && engine.camera.asksHand())
      return () => line('Do you sign with your left hand?', whichHand(engine, next))
    return undefined
  }

  /** It was meant as words after all. `kept` is a note of it that's there already, so it isn't in the Library twice. */
  const writeInstead = (signed: string, kept?: Made['note'], target?: string) => ({
    says: `Write “${shortly(signed)}”`,
    does: () => {
      dropped(kept)
      void take(signed, { wants: 'words', target })
    },
    aside: true,
  })
  const dropped = (kept?: Made['note']) => {
    if (kept) void save(nextOf(kept, { gone: true })).catch(() => {})
  }

  /** They asked for something about the words they selected, and I couldn't. "Shorter" isn't what should be there then, so nothing goes in. */
  function couldNot(why: FaultCode, { note }: Made, signed: string, tryAgain: () => void, target?: string) {
    if (why === 'sign-in-first' || why === 'who-is-this') return signIn('Sign in to keep going')()
    const isWorthIt = FAULTS[why].again || why === 'not-written'
    line(IN_SHORT[why] ?? 'That didn’t work', {
      acts: [
        ...(isWorthIt
          ? [
              {
                says: 'Try again',
                does: () => {
                  dropped(note)
                  tryAgain()
                },
              },
            ]
          : []),
        writeInstead(signed, note, target),
      ],
      stays: 'long',
    })
  }

  /** They told Kakite a text or a way of writing to keep. */
  function learned({ note, was, written, gone }: Made, signed: string) {
    const name = written?.name ?? ''
    if (note.kind === 'note') return line(`Sign what to save, and then “save that as ${name}”`, { stays: 'long' })
    const undo = () => {
      for (const change of [
        was ? nextOf(note, { words: was.words }) : nextOf(note, { gone: true }),
        ...(gone ? [bringBack(gone, signed)] : []),
      ])
        void save(change).catch(() => {})
      meanwhile('Undone', { acts: [writeInstead(signed)], stays: 'long' })
    }
    meanwhile(`${was ? 'Changed' : 'Saved'}. Sign “${name}” to use it`, {
      mark: 'done',
      acts: [
        { says: 'Good', does: next },
        { says: 'Undo', does: undo },
      ],
      stays: 'long',
    })
  }

  return {
    letMe,
    lastInRef,
    inserted,
    put,
    theirLast,
    again,
    leftToSay,
    writeInstead,
    dropped,
    couldNot,
    learned,
  }
}
export type Putting = ReturnType<typeof usePut>
