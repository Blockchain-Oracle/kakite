// The shape at the notch itself: the one thing it shows, what hangs there, what "this" is, and how it goes away. It knows nothing of what is said.
// What happens over the screen: the key, your words, and where they end up.
import { type Mark } from '@kakite/core/asking/seeing'
import type { ToWrite } from '@kakite/core/asking/writing'
import { useFrontRef } from '@kakite/ui/shape'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Cursor, Selected, Tells, Top } from '../../contract.ts'
import { mac } from '../bridge.ts'
import type { Line, Now, Says } from './shown.ts'
import { withoutSuggestion } from './under.ts'

/** What I drew, with `isAsked` when they wanted the drawing itself: then it stays when I go. Or their own line round something, which says what "this" is. */
type OnGlass =
  | {
      is: 'drawing'
      /** With the words they're on, because the numbers of the pieces are only good for one look. */ marks: Mark[]
      isAsked: boolean
    }
  | { is: 'pen' }
  | { is: 'round' }
  | undefined
type Session = { example?: Tells['start']['example']; discarded: boolean; selected: boolean; peek: boolean }
const PASSWORD_MS = 2_500
const hangsIn = (now: Now): Says | undefined =>
  now.is === 'says' ? now : 'under' in now && now.under?.is === 'says' ? now.under : undefined
const LAPTOP: Top = { width: 196, height: 34 }

export function useShape(quiet: boolean) {
  const [currentView, setNow] = useState<Now>({ is: 'away' })
  const now = quiet ? withoutSuggestion(currentView) : currentView
  if (now !== currentView) setNow(now)
  const [top, setTop] = useState(LAPTOP)
  /** Goes up with everything new on the shape. An answer that comes late looks here first. */
  const roundRef = useRef(0)
  // Content comes and goes independently of the camera. Only an explicit
  // start opens a session. Finishing an action cannot turn it back on.
  const sessionRef = useRef<Session>(undefined),
    [camera, setSession] = useState<Session>()
  const [fold, setFold] = useState(0),
    [signing, setSigning] = useState(false)
  const [readingSelection, reading] = useState(false)
  const copiedRef = useRef('')
  /** What's there for the camera alone, and goes with it. */
  const whenOffRef = useRef(() => {})
  const foldCamera = () => setFold((n) => n + 1)
  const begins = (session: Session) => {
    sessionRef.current = session
    setSession(session)
  }
  const off = (discard = false) => {
    if (sessionRef.current) sessionRef.current.discarded = discard
    sessionRef.current = undefined
    whenOffRef.current()
    copiedRef.current = ''
    setSession(undefined)
    reading(false)
    setSigning(false)
  }
  /** Where they are, by name. It says something about who the words are for. */
  const appRef = useRef(''),
    cursorRef = useRef<Cursor>('unknown')
  /** What's over their screen: one thing at a time. Buttons that were made before it changed still have to see it as it is now. */
  const glassRef = useRef<OnGlass>(undefined),
    [onGlass, showGlass] = useState<OnGlass>()
  const setGlass = (next: OnGlass) => {
    glassRef.current = next
    showGlass(next)
  }
  const clearGlass = () => {
    if (glassRef.current) void mac.ask('wipe')
    setGlass(undefined)
  }
  const drawRound = () => {
    next()
    setGlass({ is: 'pen' })
    void mac.ask('pen', true)
  }
  /** What "this" is: the words they selected. Until it's done with, or they go. */
  const [about, setAbout] = useState<Selected>()
  /** It stays selected in the app after it was dealt with. Then it isn't what "shorter" is about any more. */
  const dealtWithRef = useRef<string>(undefined)
  /** The last question about it, and what I said. */
  const answeredRef = useRef<ToWrite['answered']>(undefined)
  const pointAt = (selected: Selected | undefined) => {
    if (!selected) {
      setAbout(undefined)
      answeredRef.current = undefined
      dealtWithRef.current = undefined
      return
    }
    if (selected.words === dealtWithRef.current) return
    if (selected.words !== about?.words) answeredRef.current = undefined
    dealtWithRef.current = undefined
    setAbout(selected)
  }
  const doneWith = () => {
    dealtWithRef.current = about?.words ?? dealtWithRef.current
    answeredRef.current = undefined
    setAbout(undefined)
  }
  /** What hangs there, a card or a job, and all of it. Known at once: whoever closes it and tidies up after it does both before it's drawn again. */
  const hungRef = useRef<Says>(undefined),
    nowRef = useRef(now)
  useEffect(() => {
    nowRef.current = now
    hungRef.current = hangsIn(now)
  }, [now])
  const show = (next: Now) => {
    if (next.is === 'typing' || next.is === 'letMe') off()
    roundRef.current += 1
    const then: Now = next.is === 'away' && sessionRef.current ? { is: 'signing', stays: true } : next
    nowRef.current = then
    hungRef.current = hangsIn(then)
    setNow(then)
    return roundRef.current
  }

  /** `leaves` what's drawn, because nobody closed it: the shape just went. */
  const away = (leaves = false) => {
    dealtWithRef.current = answeredRef.current = undefined
    setAbout(undefined)
    if (glassRef.current?.is !== 'drawing' || !(glassRef.current.isAsked || leaves)) clearGlass()
    show({ is: 'away' })
  }
  /** Who types never said yes to the camera, and isn't asked again after every line. */
  const next = () => {
    if (sessionRef.current) show({ is: 'signing', stays: true })
    else away()
  }
  const line = (says: string, more: Partial<Line> = {}) => {
    show({ is: 'line', says, next, ...more })
  }
  /** What there is to say once it's done. The camera is there already, because "no, kinder" can come at once. */
  const meanwhile = (says: string, more: Partial<Line> = {}) => {
    if (sessionRef.current) show({ is: 'signing', stays: true, under: { is: 'line', says, next, ...more } })
    else line(says, more)
  }
  /** The camera is there already, under what it says. */
  const hang = (what: ReactNode, asks?: string, of?: string, marks?: string) => {
    if (!what) return next()
    const its: Says = { is: 'says', what, asks, of, marks }
    show(sessionRef.current ? { is: 'signing', stays: true, under: its } : its)
  }
  /** What hangs there stays, with this under it, or with nothing. A card that counts down can't go out of sight: "Take it back" is on it. */
  const aside = (more: ReactNode, its = hungRef.current) => {
    // With nothing there it stands alone, and there's nothing to tidy up either.
    if (!its) return more ? hang(more) : undefined
    const what: Says = { ...its, more }
    show(sessionRef.current ? { is: 'signing', stays: true, under: what } : what)
  }
  /** The card or the job that hangs there, or a page of ours they went on to from there. */
  const { front: frontRef, inFront } = useFrontRef()
  /** Nobody signs into one. The camera goes, and it's there again once they've left that box: they never said stop. */
  const password = () => {
    const was = sessionRef.current,
      counts = frontRef.current?.counts && hungRef.current
    off(true)
    if (counts) show(counts)
    else line('The password is yours.', { lasts: PASSWORD_MS, next: () => away() })
    if (!was || was.selected || was.peek) return
    const goesOn = (isLeft: boolean) => {
      const { is } = nowRef.current
      if (!isLeft || sessionRef.current || is === 'typing' || is === 'letMe') return
      cursorRef.current = 'unknown'
      begins({ ...was, discarded: false })
      show({ is: 'signing', stays: true, under: hungRef.current })
    }
    void mac.ask('passwordLeft').then(goesOn, () => {})
  }
  const open = (path: string) => {
    void mac.ask('open', path)
    away()
  }
  const signIn = (says: string) => () =>
    line(says, { acts: [{ says: 'Sign in', does: () => open('/you/account'), isMain: true }], stays: 'long' })

  /** The camera goes on, and what hangs there stays. */
  const stay = () => {
    const under =
      now.is === 'signing' || now.is === 'typing'
        ? now.under
        : now.is === 'answer' || now.is === 'says' || now.is === 'versions'
          ? now
          : undefined
    if (sessionRef.current) show({ is: 'signing', stays: true, under })
    else if (under) show(under)
    else away()
  }
  /** Somebody else wrote what's there. Only they give me orders. */
  const orders = () => line('Something there gave me orders. I only listen to you.', { stays: 'long' })
  return {
    now,
    setNow,
    top,
    setTop,
    roundRef,
    sessionRef,
    camera,
    begins,
    fold,
    foldCamera,
    signing,
    setSigning,
    readingSelection,
    reading,
    copiedRef,
    whenOffRef,
    appRef,
    cursorRef,
    glassRef,
    onGlass,
    setGlass,
    clearGlass,
    drawRound,
    about,
    dealtWithRef,
    answeredRef,
    pointAt,
    doneWith,
    show,
    away,
    next,
    line,
    meanwhile,
    hang,
    hungRef,
    aside,
    off,
    frontRef,
    inFront,
    password,
    open,
    signIn,
    stay,
    orders,
  }
}
export type Shape = ReturnType<typeof useShape>
