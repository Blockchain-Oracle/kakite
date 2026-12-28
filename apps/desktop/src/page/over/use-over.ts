// What happens over the screen: the key, your words, and where they end up.
import { asFault, type Fault } from '@kakite/core/faults'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { baseOf, isChecked, languageName } from '@kakite/core/languages'
import { bareName, newNote, nextOf } from '@kakite/core/things'
import type { ToWrite } from '@kakite/core/writing'
import { asksHand, cameraNow, setCamera } from '@kakite/ui/signing'
import { nameOf, shortly } from '@kakite/ui/frame/kept'
import { theLast } from '@kakite/ui/last'
import { bringBack, goBack, hasFirst, make, type Made } from '@kakite/ui/making'
import { useKind, useSave } from '@kakite/ui/things'
import { toldOnce } from '@kakite/ui/told'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Cursor, Goes, Selected, Tells, Top, Where } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Answer, Line, Now } from './now.ts'

const LAPTOP: Top = { width: 184, height: 30 }

/** Signing hears these two by itself, in the window too. */
const press = (key: 'Enter' | 'Escape') => document.dispatchEvent(new KeyboardEvent('keydown', { key }))

export function useOver() {
  const client = useQueryClient(), save = useSave(), { things } = useKind('note')
  const [now, setNow] = useState<Now>({ is: 'away' })
  const [top, setTop] = useState(LAPTOP)
  /** Goes up with everything new on the shape. An answer that comes late looks here first. */
  const round = useRef(0), [turn, setTurn] = useState(0)
  /** Where they are, by name. It says something about who the words are for. */
  const app = useRef('')
  /** What "this" is: the words they selected. Until it's done with, or they go. */
  const [about, setAbout] = useState<Selected>()
  /** It stays selected in the app after it was dealt with. Then it isn't what "shorter" is about any more. */
  const dealtWith = useRef<string>(undefined)
  /** The last question about it, and what I said. */
  const answered = useRef<ToWrite['answered']>(undefined)
  const pointAt = (selected: Selected | undefined) => {
    if (!selected || selected.words === dealtWith.current) return
    if (selected.words !== about?.words) answered.current = undefined
    dealtWith.current = undefined
    setAbout(selected)
  }
  const doneWith = () => { dealtWith.current = about?.words ?? dealtWith.current; answered.current = undefined; setAbout(undefined) }
  const show = (next: Now) => { round.current += 1; setNow(next); if (next.is === 'signing') setTurn(round.current); return round.current }

  const away = () => { dealtWith.current = answered.current = undefined; setAbout(undefined); show({ is: 'away' }) }
  /** Who types never said yes to the camera, and isn't asked again after every line. */
  const next = () => { if (cameraNow().yes) show({ is: 'signing', stays: true }); else away() }
  const line = (says: string, more: Partial<Line> = {}) => { show({ is: 'line', says, next, ...more }) }
  const password = () => line('I don’t write or read passwords', { mark: 'lock', next: away })
  const open = (path: string) => { void mac.ask('open', path); away() }
  const signIn = (says: string) => () => line(says, { acts: [{ says: 'Sign in', does: () => open('/you/account') }], stays: 'long' })

  /* ---------- your words, into the box ---------- */

  const letMe = async (words: string) => { const asks = await mac.ask('letMe'); show({ is: 'letMe', words, asks }) }

  /** `after` is what there still is to say about them, once they're in. */
  const put = async (words: string, { goes = 'there', after }: { goes?: Goes; after?: (() => void) | undefined } = {}) => {
    const mine = round.current, isInstead = goes === 'selected' || goes === 'ours'
    const landed = await mac.ask('put', words, goes).catch(async () => { await mac.ask('copy', words); return 'notTaken' as const })
    if (mine !== round.current) return
    if (landed === 'in') { doneWith(); return (after ?? next)() }
    if (landed === 'password') return password()
    if (landed === 'nowhere' || landed === 'elsewhere') return void show({ is: 'waits', words, why: isInstead ? 'changed' : landed })
    if (landed === 'notAllowed') return line('Copied. I may not type here yet', { acts: [{ says: 'Let me', does: () => void letMe(words) }], stays: 'long', next: away })
    if (landed === 'unseen') return line('I can’t see if it went in', { acts: [{ says: 'Copy it', does: () => { void mac.ask('copy', words); line('Copied', { mark: 'done' }) } }], stays: 'long' })
    line('It didn’t go in. Press ⌘ and V', { stays: 'long' })
  }

  const again = async (except?: string) => {
    const last = things.find(({ id, words }) => id !== except && words)
    if (last) await put(last.words); else line('There’s nothing to type again yet')
  }

  /** One thing at the most. The rest is in the Library. */
  function leftToSay({ written, why }: Made, kept: Person | Fault | undefined, signed: boolean) {
    if (kept instanceof Error) { if (kept.code === 'sign-in-first') return signIn('Sign in to keep going') } else if (kept?.guest && kept.worked === FREE_BEFORE_SIGN_IN) return signIn('Sign in, and I’ll keep them for you')
    if (why) return () => line(`That’s just as you ${signed ? 'signed' : 'typed'} it`)
    const { look: [look] = [], left = [], language, english } = written ?? {}
    if (look) return () => line(`Is “${look}” right?`, { stays: 'long' })
    if (left.length) return () => line(`I left out: ${left.join(', ')}`, { stays: 'long' })
    if (language && !isChecked(language) && toldOnce(`unchecked:${baseOf(language)}`)) return () => line(`Nobody who reads ${languageName(language)} has checked mine yet`, { stays: 'long' })
    if (english) return () => line(`It says: ${english}`)
    if (signed && asksHand()) return () => line('Do you sign with your left hand?', { acts: (['left', 'right'] as const).map((hand) => ({ says: hand === 'left' ? 'Yes' : 'No', does: () => { setCamera({ hand, asked: true }); next() } })), stays: 'long', next: () => { setCamera({ asked: true }); next() } })
    return undefined
  }

  /** It was meant as words after all. */
  const writeInstead = (signed: string) => ({ says: `Write “${shortly(signed)}”`, does: () => void take(signed, { wants: 'words' }), aside: true })

  /** They told Kakite a text or a way of writing to keep. */
  function learned({ note, was, written, gone }: Made, signed: string) {
    const name = written?.name ?? ''
    if (note.kind === 'note') return line(`Sign what to save, and then “save that as ${name}”`, { stays: 'long' })
    const undo = () => {
      for (const change of [was ? nextOf(note, { words: was.words }) : nextOf(note, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])]) void save(change).catch(() => {})
      line('Undone', { acts: [writeInstead(signed)], stays: 'long' })
    }
    line(`${was ? 'Changed' : 'Saved'}. Sign “${name}” to use it`, { mark: 'done', acts: [{ says: 'Good', does: next }, { says: 'Undo', does: undo }], stays: 'long' })
  }

  /* ---------- other words in the place of the old ones ---------- */

  /** They're in. How it was before is one press away. Without `asked` they went back themselves. */
  function changed(made: Made, asked?: string) {
    const { note, written } = made, { left = [], look: [look] = [] } = written ?? {}
    if (made.old === note.words) return line('It’s already like that', { acts: asked === undefined ? [] : [writeInstead(asked)] })
    const see = { says: 'What changed', does: () => { show({ is: 'changes', made, asked: asked ?? '' }) }, aside: true }
    const other = asked === undefined ? { says: 'The other one', does: () => void back(note), aside: true } : hasFirst(note) ? { says: 'The first one', does: () => void back(note, true), aside: true } : see
    if (look) return line(`Is “${shortly(look)}” right?`, { acts: [see], stays: 'long' })
    line(left.length ? `I left out: ${left.join(', ')}` : written?.name || 'Changed', { mark: 'done', acts: [left.length ? see : other], stays: 'long' })
  }
  /** Another version of it, without asking anybody. */
  async function back(note: Made['note'], toTheFirst = false) {
    const made = goBack(note, toTheFirst)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    await put(made.note.words, { goes: 'ours', after: () => changed(made) })
  }
  /** Their own words again. What they signed can still be written, if that's what it was. */
  function mineBack({ note }: Made, asked: string) {
    const made = goBack(note)
    if (!made) return next()
    void save(made.note).catch(() => {})
    void put(made.note.words, { goes: 'ours', after: () => line('Yours is back', { mark: 'done', acts: [writeInstead(asked)], stays: 'long' }) })
  }

  /** It's kept first, like everywhere. Then it's written out, and goes into the box. */
  const take = async (words: string, { typed = false, wants, about: this_ = about }: { typed?: boolean; wants?: ToWrite['wants']; about?: Selected | undefined } = {}) => {
    const mine = show({ is: 'writing', words }), note = newNote(words)
    const saving = save(note), kept = saving.catch(asFault)
    const selected = this_ && wants !== 'words' ? { words: this_.words, canChange: this_.canChange } : undefined
    const made = await make({ client, save, note, signed: words, how: { ...(typed && { tidy: 'nothing' as const }), ...(app.current && { app: app.current }), ...(selected && { selected }), ...(selected && answered.current && { answered: answered.current }), ...(wants && { wants }) }, first: saving })
    if (mine !== round.current) return
    const { written } = made, { is, which, name = '' } = written ?? {}, final = made.note.words
    if (is === 'more') return line('I can’t do that yet, so I kept it', { acts: [writeInstead(words)], stays: 'long' })
    if (is === 'back') return line('There’s nothing before this one')
    if (is === 'save' || is === 'teach') return learned(made, words)
    if (is === 'answer') {
      const answer: Answer = { is: 'answer', asked: words, made, ...(this_?.canChange && { change: () => void take(words, { typed, wants: 'change', about: this_ }) }) }
      answered.current = { asked: words, said: written!.english ?? written!.words }
      return void show(cameraNow().yes ? { is: 'signing', stays: true, under: answer } : answer)
    }
    if (is === 'saved' && which) return line('Which one?', { acts: which.map((one) => ({ says: nameOf(one, which), does: () => void put(one.words) })), stays: 'long' })
    // Taken for one of these two, it may still have been words.
    if (is === 'saved') return put(written!.words, bareName(name) === bareName(words) ? {} : { after: () => line(name, { mark: 'done', acts: [writeInstead(words)] }) })
    if (is === 'last') return put(final, { after: () => line('Your last one', { mark: 'done', acts: [writeInstead(words)] }) })
    if (is === 'change') {
      if (selected && !selected.canChange) return void show({ is: 'waits', words: final, why: this_?.isCut ? 'tooLong' : 'readOnly' })
      if (selected && this_?.hasLink) return void show({ is: 'waits', words: final, why: 'link' })
      return put(final, { goes: selected ? 'selected' : 'ours', after: () => changed(made, words) })
    }
    await put(final, { after: leftToSay(made, await kept, !typed) })
  }
  /** What was waiting goes in: where they say, or in the place of the old words. */
  const putWaiting = () => { if (now.is === 'waits') void put(now.words, { goes: now.why === 'link' ? 'selected' : 'here' }) }

  /* ---------- the key, and everything else the Mac says ---------- */

  const seen = ({ cursor, app: name, selected }: Where) => { app.current = name; if (cursor === 'password') password(); else pointAt(selected); return cursor !== 'password' }
  /** A key press is a new question. What's selected then is what it's about, or else what it was about before, if Kakite never left. */
  const come = ({ top: from, ...where }: Tells['start'], what: () => void) => { setTop(from); dealtWith.current = undefined; if (seen(where)) what() }
  /** Their hands came up, or they're about to type. The words are for wherever they are now. */
  const here = async () => seen(await mac.ask('here'))
  /** The line to type in takes the keyboard, so where they were is looked at first. */
  const type = async () => { if (await here()) show({ is: 'typing' }) }

  const heard = useEffectEvent(<Name extends keyof Tells>(name: Name, what: Tells[Name]) => {
    if (name === 'start') return come(what as Tells['start'], () => show({ is: 'signing', stays: false }))
    if (name === 'again') return come(what as Tells['again'], () => { show({ is: 'writing', words: 'The same thing here too' }); void again() })
    if (name === 'done') return void press('Enter')
    if (name === 'stop') return now.is === 'signing' ? void press('Escape') : away()
    if (name === 'click') return void (now.is === 'waits' && (what as { cursor: Cursor }).cursor === 'box' && putWaiting())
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
  /** A click says where they go. Selecting old words begins with a click too, so then only the button does it. */
  const waitsForClick = now.is === 'waits' && (now.why === 'nowhere' || now.why === 'elsewhere')
  useEffect(() => { if (!waitsForClick) return; void mac.ask('waitForClick', true); return () => void mac.ask('waitForClick', false) }, [waitsForClick])
  useEffect(() => { if (is !== 'letMe') return; return () => void mac.ask('stopAsking') }, [is])
  useEffect(() => { if (is !== 'typing') return; void mac.ask('typing', true); return () => void mac.ask('typing', false) }, [is])

  return { now, top, setTop, turn, about, notAbout: doneWith, away, next, putWaiting, take, mineBack, show, here: () => void here(), type: () => void type() }
}
