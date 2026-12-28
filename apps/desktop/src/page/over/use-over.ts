// What happens over the screen: the key, your words, and where they end up.
import { asFault, type Fault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { newNote, nextOf } from '@kakite/core/things'
import type { Written } from '@kakite/core/writing'
import { asksHand, setCamera } from '@kakite/ui/signing'
import { useSave, useThings } from '@kakite/ui/things'
import { make } from '@kakite/ui/frame/kept'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Cursor, Tells, Top } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Line, Now } from './now.ts'

const LAPTOP: Top = { width: 184, height: 30 }

/** Signing hears these two by itself, in the window too. */
const press = (key: 'Enter' | 'Escape') => document.dispatchEvent(new KeyboardEvent('keydown', { key }))

export function useOver() {
  const client = useQueryClient(), save = useSave(), { things } = useThings()
  const [now, setNow] = useState<Now>({ is: 'away' })
  const [top, setTop] = useState(LAPTOP)
  /** Goes up with everything new on the shape. An answer that comes late looks here first. */
  const round = useRef(0), [turn, setTurn] = useState(0)
  const show = (next: Now) => { round.current += 1; setNow(next); if (next.is === 'signing') setTurn(round.current); return round.current }

  const away = () => { show({ is: 'away' }) }
  const next = () => { show({ is: 'signing', stays: true }) }
  const line = (says: string, more: Partial<Line> = {}) => { show({ is: 'line', says, next, ...more }) }
  const password = () => line('I don’t write or read passwords', { mark: 'lock', next: away })
  const open = (path: string) => { void mac.ask('open', path); away() }
  const signIn = (says: string) => () => line(says, { acts: [{ says: 'Sign in', does: () => open('/you/account') }], stays: 'long' })

  /* ---------- your words, into the box ---------- */

  const letMe = async (words: string) => { const asks = await mac.ask('letMe'); show({ is: 'letMe', words, asks }) }

  /** `after` is what there still is to say about them, once they're in. */
  const put = async (words: string, { here = false, after }: { here?: boolean; after?: (() => void) | undefined } = {}) => {
    const mine = round.current
    const landed = await mac.ask('put', words, here).catch(async () => { await mac.ask('copy', words); return 'notTaken' as const })
    if (mine !== round.current) return
    if (landed === 'in') return (after ?? next)()
    if (landed === 'password') return password()
    if (landed === 'nowhere' || landed === 'elsewhere') return void show({ is: 'waits', words, why: landed })
    if (landed === 'notAllowed') return line('Copied. I may not type here yet', { acts: [{ says: 'Let me', does: () => void letMe(words) }], stays: 'long', next: away })
    if (landed === 'unseen') return line('I can’t see if it went in', { acts: [{ says: 'Copy it', does: () => { void mac.ask('copy', words); line('Copied', { mark: 'done' }) } }], stays: 'long' })
    line('It didn’t go in. Press ⌘ and V', { stays: 'long' })
  }

  const again = async (except?: string) => {
    const last = things.find(({ id, kind, words }) => kind === 'note' && id !== except && words)
    if (last) await put(last.words); else line('There’s nothing to type again yet')
  }

  /** One thing at the most. The rest is in the Library. */
  function leftToSay({ written, why, kept, signed }: { written: Written | undefined; why: Fault | undefined; kept: Person | Fault | undefined; signed: boolean }) {
    if (kept instanceof Error) { if (kept.code === 'sign-in-first') return signIn('Sign in to keep going') } else if (kept?.guest && kept.worked === FREE_BEFORE_SIGN_IN) return signIn('Sign in, and I’ll keep them for you')
    if (why) return () => line('That’s just as you signed it')
    const [look] = written?.look ?? [], left = written?.left ?? []
    if (look) return () => line(`Is “${look}” right?`, { stays: 'long' })
    if (left.length) return () => line(`I left out: ${left.join(', ')}`, { stays: 'long' })
    if (signed && asksHand()) return () => line('Do you sign with your left hand?', { acts: (['left', 'right'] as const).map((hand) => ({ says: hand === 'left' ? 'Yes' : 'No', does: () => { setCamera({ hand, asked: true }); next() } })), stays: 'long', next: () => { setCamera({ asked: true }); next() } })
    return undefined
  }

  /** It's kept first, like everywhere. Then it's written out, and goes into the box. */
  const take = async (words: string, { typed = false } = {}) => {
    const mine = show({ is: 'writing', words }), note = newNote(words)
    const saving = save(note), kept = saving.catch(asFault)
    const { note: made, written, why } = await make({ client, save, note, signed: words, tidy: typed ? 'nothing' : undefined, first: saving })
    if (written?.is === 'last') void save(nextOf(note, { gone: true })).catch(() => {})
    if (mine !== round.current) return
    if (written?.is === 'last') return again(note.id)
    if (written?.is === 'more') return line('I can’t do that yet, so I kept it')
    await put(made.words, { after: leftToSay({ written, why: why && asFault(why), kept: await kept, signed: !typed }) })
  }

  /* ---------- the key, and everything else the Mac says ---------- */

  const come = ({ cursor, top: from }: Tells['start'], what: () => void) => { setTop(from); if (cursor === 'password') password(); else what() }
  /** Their hands came up, or they're about to type. The words are for wherever they are now. */
  const here = async () => { const isPassword = (await mac.ask('here')) === 'password'; if (isPassword) password(); return !isPassword }
  /** The line to type in takes the keyboard, so where they were is looked at first. */
  const type = async () => { if (await here()) show({ is: 'typing' }) }

  const heard = useEffectEvent(<Name extends keyof Tells>(name: Name, what: Tells[Name]) => {
    if (name === 'start') return come(what as Tells['start'], () => show({ is: 'signing', stays: false }))
    if (name === 'again') return come(what as Tells['again'], () => { show({ is: 'writing', words: 'The same thing here too' }); void again() })
    if (name === 'done') return void press('Enter')
    if (name === 'stop') return now.is === 'signing' ? void press('Escape') : away()
    if (name === 'click') return void (now.is === 'waits' && (what as { cursor: Cursor }).cursor === 'box' && put(now.words, { here: true }))
    if (name === 'letMe') { setTop((what as Tells['letMe']).top); return void letMe('') }
    if (now.is === 'letMe') { const { words } = now; line('Thank you. Go on', { mark: 'done', next: words ? () => show({ is: 'waits', words, why: 'nowhere' }) : away }) }
  })
  useEffect(() => {
    const names = ['start', 'done', 'stop', 'again', 'click', 'letMe', 'allowed'] as const
    const stops = names.map((name) => mac.hear(name, (what) => heard(name, what)))
    return () => stops.forEach((stop) => stop())
  }, [])

  const { is } = now
  useEffect(() => { void mac.ask('now', is === 'away' || is === 'signing' ? is : 'there') }, [is])
  useEffect(() => { if (is !== 'waits') return; void mac.ask('waitForClick', true); return () => void mac.ask('waitForClick', false) }, [is])
  useEffect(() => { if (is !== 'letMe') return; return () => void mac.ask('stopAsking') }, [is])
  useEffect(() => { if (is !== 'typing') return; void mac.ask('typing', true); return () => void mac.ask('typing', false) }, [is])

  return { now, top, setTop, turn, away, next, put, take, here: () => void here(), type: () => void type() }
}
