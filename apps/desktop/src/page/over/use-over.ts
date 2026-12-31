// What happens over the screen: the key, your words, and where they end up.
import { asksForAnswers, whichOffered, type Answers, type Offered, type ToAnswer } from '@kakite/core/answering'
import { gapsIn, saidToCard, saidToGap } from '@kakite/core/cards'
import { leavePlace } from '@kakite/core/signing/place'
import { addressOf } from '@kakite/core/places'
import { asksForAll, asksToDraw, asksToSign } from '@kakite/core/signing/to-sign'
import { asksToShow, withName } from '@kakite/core/talk/phrases'
import { inDanger } from '@kakite/core/danger'
import { asFault, Fault as AFault, FAULTS, type Fault, type FaultCode } from '@kakite/core/faults'
import { saysYes } from '@kakite/core/jobs'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Person } from '@kakite/core/me'
import { baseOf, isChecked, languageName } from '@kakite/core/languages'
import { refusesMemory, NO_SECRETS } from '@kakite/core/memory'
import { bareName, newNote, nextOf, type Body } from '@kakite/core/things'
import { inList, type Mark, type Unseen } from '@kakite/core/seeing'
import type { ToWrite, Written } from '@kakite/core/writing'
import { answersTo, asLetter, lookUp, othersOf } from '@kakite/ui/answering'
import { begin } from '@kakite/ui/jobs'
import { asksHand, cameraNow, setCamera } from '@kakite/ui/signing'
import { audienceNow, useAudience } from '@kakite/ui/audience'
import { namesOf, ToPick } from '@kakite/ui/frame/answers'
import { InDanger } from '@kakite/ui/frame/danger'
import { saysOpen } from '@kakite/ui/frame/gaps'
import { KeptPhrase, Started } from '@kakite/ui/frame/written-result'
import { nameOf, shortly } from '@kakite/ui/short-name'
import { Told, useTellsLine } from '@kakite/ui/frame/remembered'
import { theLast } from '@kakite/ui/last'
import { nameNow, whenLeft, whileHere } from '@kakite/ui/me'
import { useFront } from '@kakite/ui/frame/front'
import { ALL_IT_SAYS, CHANGED, useMeant, useSigns, useWaitsForHands, WHAT_IT_SAYS } from '@kakite/ui/frame/signer'
import type { InFront } from '@kakite/ui/shape'
import type { Signed } from '@kakite/ui/signed'
import { INSERTION_ACTIONS_MS, useInsertions } from './insertions.tsx'
import { asWent, bringBack, goBack, hasFirst, isDraft, make, makeAgain, withWords, type Made } from '@kakite/ui/making'
import { asPicture } from '@kakite/ui/parts/drawn'
import { Reply } from '@kakite/ui/parts/reply'
import { asChange, useKind, useSave } from '@kakite/ui/things'
import { toldOnce, untold } from '@kakite/ui/told'
import { useQueryClient } from '@tanstack/react-query'
import { createElement, useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { Cursor, Goes, LooksHow, Selected, Tells, Top, Where } from '../../contract.ts'
import { mac } from '../bridge.ts'
import { ToFill } from './to-fill.tsx'
import type { Act, Answer, Line, Now, Says } from './now.ts'
import { roomFor } from './room.ts'

/** Asked so often, and then only You, "What I see", still knows about it. */
const ASKED_TIMES = [1, 2, 3],
  OFFERS = 'offers-'
const WHAT_TO_SAY = 'What should I say?',
  WHICH = 'Which one? Or sign your own'
/** So long "send it" can still be about what I put in the box. */
const STILL_THERE_MS = 600_000
/** By then the words stand where they were typing. */
const SAYS_LEARNED_AFTER_MS = 1_500
const SELECTION_END_MS = 6_000,
  SHORT_END_MS = 7_000,
  COPIED_MS = 2_000
type Session = { example?: Tells['start']['example']; discarded: boolean; selected: boolean; peek: boolean }
const LAPTOP: Top = { width: 196, height: 34 }
/** They press the number, and it's as if they had signed this. */
const THE_ONE = ['The first one.', 'The second one.', 'The third one.', 'The fourth one.', 'The fifth one.']

/** Beside two buttons there's only room for this much. */
const IN_SHORT: Partial<Record<FaultCode, string>> = {
  'no-internet': 'No internet',
  'your-day-used': 'That’s all for today',
  stopped: 'Not right now',
}

/** Signing hears these two by itself, in the window too. */
const cancelBox = () => void mac.ask('cancelBox')
const press = (key: 'Enter' | 'Escape') =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))

const withItsWords = ({ piece: _, ...mark }: Mark, words: string | undefined): Mark => ({
  ...mark,
  ...(words && { words }),
})
/** They're gone, or it isn't about that any more. */
const CLOSED: Unseen = { unseen: 'closed' }
const NONE: Answers = {
  is: 'nothing',
  from: '',
  wants: '',
  isGroup: false,
  to: [],
  offered: [],
  learned: { all: 0, same: 0 },
}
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

/** What went in is in another language, so it's said in English too. Once for each language: nobody has checked it. */
const inEnglish = ({ language, english }: Pick<Written, 'language' | 'english'>) =>
  [
    language && !isChecked(language) && toldOnce(`unchecked:${baseOf(language)}`)
      ? `Nobody who reads ${languageName(language)} has checked mine yet.`
      : '',
    english ? `It says: ${english}` : '',
  ]
    .filter(Boolean)
    .join(' ')

/** Beside the camera, which goes on. What hangs there already stays. */
const withUnder =
  (under: Line | Says) =>
  (was: Now): Now =>
    was.is === 'signing' && !was.under ? { ...was, under } : was
// Closing the camera promotes what's underneath it. Drop the unsolicited
// suggestion in either position, leaving requested work in place.
function withoutSuggestion(was: Now): Now {
  if ('automatic' in was && was.automatic) return { is: 'away' }
  if ('under' in was && was.under && 'automatic' in was.under && was.under.automatic)
    return { ...was, under: undefined }
  return was
}
const toOf = ({ body }: Made['note']) => (body as Body<'note'>).to ?? ''
const lookAt = (how: LooksHow, target?: string) =>
  mac.ask('look', how, target).catch((): Unseen => ({ unseen: 'nothing' }))

export function useOver() {
  const tellsLine = useTellsLine()
  const client = useQueryClient(),
    save = useSave(),
    { things } = useKind('note')
  const { quiet } = useAudience()
  const [currentView, setNow] = useState<Now>({ is: 'away' })
  const now = quiet ? withoutSuggestion(currentView) : currentView
  if (now !== currentView) setNow(now)
  const [top, setTop] = useState(LAPTOP)
  /** Goes up with everything new on the shape. An answer that comes late looks here first. */
  const round = useRef(0)
  // Content comes and goes independently of the camera. Only an explicit
  // start opens a session. Finishing an action cannot turn it back on.
  const current = useRef<Session>(undefined),
    [camera, setSession] = useState<Session>()
  const [fold, setFold] = useState(0),
    [signing, setSigning] = useState(false),
    /** Their hands are up, or what they signed is still being read. */ [isSigning, setIsSigning] = useState(false)
  const [readingSelection, reading] = useState(false)
  const copied = useRef('')
  const foldCamera = () => setFold((n) => n + 1)
  const off = (discard = false) => {
    if (current.current) current.current.discarded = discard
    current.current = undefined
    inserted.clear()
    copied.current = ''
    setSession(undefined)
    reading(false)
    setSigning(false)
    setIsSigning(false)
  }
  /** Where they are, by name. It says something about who the words are for. */
  const app = useRef(''),
    cursor = useRef<Cursor>('unknown')
  /** What's over their screen: one thing at a time. Buttons that were made before it changed still have to see it as it is now. */
  const glass = useRef<OnGlass>(undefined),
    [onGlass, showGlass] = useState<OnGlass>()
  const setGlass = (next: OnGlass) => {
    glass.current = next
    showGlass(next)
  }
  const clearGlass = () => {
    if (glass.current) void mac.ask('wipe')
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
  const dealtWith = useRef<string>(undefined)
  /** The last question about it, and what I said. */
  const answered = useRef<ToWrite['answered']>(undefined)
  const pointAt = (selected: Selected | undefined) => {
    if (!selected) {
      setAbout(undefined)
      answered.current = undefined
      dealtWith.current = undefined
      return
    }
    if (selected.words === dealtWith.current) return
    if (selected.words !== about?.words) answered.current = undefined
    dealtWith.current = undefined
    setAbout(selected)
  }
  const doneWith = () => {
    dealtWith.current = about?.words ?? dealtWith.current
    answered.current = undefined
    setAbout(undefined)
  }
  const show = (next: Now) => {
    if (next.is === 'typing' || next.is === 'letMe') off()
    round.current += 1
    setNow(next.is === 'away' && current.current ? { is: 'signing', stays: true } : next)
    return round.current
  }

  /** `leaves` what's drawn, because nobody closed it: the shape just went. */
  const away = (leaves = false) => {
    dealtWith.current = answered.current = undefined
    setAbout(undefined)
    if (glass.current?.is !== 'drawing' || !(glass.current.isAsked || leaves)) clearGlass()
    show({ is: 'away' })
  }
  /** Who types never said yes to the camera, and isn't asked again after every line. */
  const next = () => {
    if (current.current) show({ is: 'signing', stays: true })
    else away()
  }
  const line = (says: string, more: Partial<Line> = {}) => {
    show({ is: 'line', says, next, ...more })
  }
  /** What there is to say once it's done. The camera is there already, because "no, kinder" can come at once. */
  const meanwhile = (says: string, more: Partial<Line> = {}) => {
    if (current.current) show({ is: 'signing', stays: true, under: { is: 'line', says, next, ...more } })
    else line(says, more)
  }
  /** The camera is there already, under what it says. */
  const hang = (what: ReactNode, asks?: string) => {
    if (!what) return next()
    const its: Says = { is: 'says', what, asks }
    show(current.current ? { is: 'signing', stays: true, under: its } : its)
  }
  /** What hangs there stays, with this under it, or with nothing. A card that counts down can't go out of sight: "Take it back" is on it. */
  const hung = useRef<Says>(undefined)
  useEffect(() => {
    hung.current = now.is === 'says' ? now : 'under' in now && now.under?.is === 'says' ? now.under : undefined
  }, [now])
  const aside = (more: ReactNode) => {
    const its = hung.current
    if (!its) return hang(more)
    const what: Says = { ...its, more }
    show(current.current ? { is: 'signing', stays: true, under: what } : what)
  }
  /** The card or the job that hangs there, or a page of ours they went on to from there. */
  const front = useRef<InFront>(undefined),
    inFront = useCallback((what: InFront) => {
      front.current = what
      return () => {
        if (front.current === what) front.current = undefined
      }
    }, [])
  const toFront = useFront({
      front,
      at: 'over',
      say: hang,
      aside,
      keep: (words, how = {}) => take(words, how),
      seen: (words) => signs.seen(words),
    }),
    { theJob } = toFront
  /** Those that were asked for in here. They go on beside the resting shape. */
  const [begun, setBegun] = useState<string[]>([])
  /** Somebody who signs to them. They stay when the shape goes up. */
  const signs = useSigns(),
    { means, meant } = useMeant()
  const password = () => {
    off(true)
    line('I don’t write or read passwords', { mark: 'lock', next: () => away() })
  }
  const closeCamera = () => {
    if (!current.current) return
    off()
    if (now.is === 'waits' && now.copied && now.why === 'nowhere') line('Copied', { duration: COPIED_MS })
    else if (now.is === 'signing' && now.under) show(now.under)
    else if (now.is === 'signing' || now.is === 'writing' || now.is === 'waits') away()
  }
  const { isAt } = useWaitsForHands(signs)
  const closes = useEffectEvent(closeCamera)
  const short = signs.shown?.is === 'short'
  useEffect(() => {
    if (!readingSelection || isAt) return
    const timer = setTimeout(closes, short ? SHORT_END_MS : SELECTION_END_MS)
    return () => clearTimeout(timer)
  }, [readingSelection, isAt, short])
  const open = (path: string) => {
    void mac.ask('open', path)
    away()
  }
  const signIn = (says: string) => () =>
    line(says, { acts: [{ says: 'Sign in', does: () => open('/you/account') }], stays: 'long' })

  /** The camera goes on, and what hangs there stays. */
  const stay = () => {
    const under =
      now.is === 'signing' || now.is === 'typing'
        ? now.under
        : now.is === 'answer' || now.is === 'says'
          ? now
          : undefined
    if (current.current) show({ is: 'signing', stays: true, under })
    else if (under) show(under)
    else away()
  }
  /** "Sign this to me": what they selected, or else what hangs there. With neither it's what's on their screen, which is read first. */
  const signIt = (words: string, selection?: Selected) => {
    const its = selection ? { words: selection.words } : meant()
    if (its) {
      stay()
      return void signs.signTo(its.words, its.how)
    }
    const isAll = asksForAll(words)
    signs.wants(isAll)
    void take(isAll ? ALL_IT_SAYS : WHAT_IT_SAYS, { typed: true })
  }
  /** The same as signing "send", and only for what they've just seen signed. */
  const sendMine = (its: string, id: string | undefined) => {
    const it = meant()
    if (it?.words === its && it.how?.mine?.id === id) void take('Send', { typed: true })
    else line(CHANGED)
  }

  /* ---------- your words, into the box ---------- */

  const letMe = async (words: string, goOn?: () => void) => {
    const asks = await mac.ask('letMe')
    show({ is: 'letMe', words, asks, ...(goOn && { goOn }) })
  }

  /** `old` is what they take the place of. `after` is what there still is to say about them, once they're in. */
  const lastIn = useRef<{ words: string; at: number }>(undefined)
  const inserted = useInsertions(quiet, {
    say: (message) => line(message),
    sign: (words) => {
      stay()
      void signs.signTo(words, { isPressed: true })
    },
    repeat: (words, target) => put(words, { target, goes: 'here' }),
    corrected: (words) => {
      lastIn.current = words ? { words, at: Date.now() } : undefined
    },
  })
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
    const mine = round.current,
      isHere = whileHere(),
      isInstead = goes === 'selected' || goes === 'ours' || goes === 'these'
    const name = app.current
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
    if (isHere() && landed === 'in') lastIn.current = { words, at: Date.now() }
    if (landed === 'in') went()
    if (mine !== round.current) return
    if (landed === 'in') {
      copied.current = ''
      doneWith()
      if (result === 'behind')
        return line(name ? `In ${name}.` : 'In the other window.', { mark: 'done', next: after ?? next })
      if (insertion && current.current) foldCamera()
      return (after ?? next)()
    }
    if (landed === 'cancelled') return
    if (landed === 'password') return password()
    if (landed === 'nowhere' || landed === 'elsewhere') {
      // Only words begun outside any box follow a later click. A changed
      // destination always needs a deliberate “Put it here”.
      if (!isInstead && target && current.current) {
        if (landed === 'nowhere') {
          words = [copied.current, words].filter(Boolean).join('\n')
          copied.current = words
        } else copied.current = ''
        const copiedIt = await mac.ask('copy', words).then(
          () => true,
          () => false,
        )
        if (mine !== round.current) return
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
    lastIn.current && (!note || lastIn.current.at >= Date.parse(note.madeAt)) ? lastIn.current.words : note?.words
  const again = async (target?: string) => {
    const last = lastIn.current?.words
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
    if (signed && asksHand())
      return () =>
        line('Do you sign with your left hand?', {
          acts: (['left', 'right'] as const).map((hand) => ({
            says: hand === 'left' ? 'Yes' : 'No',
            does: () => {
              setCamera({ hand, asked: true })
              next()
            },
          })),
          stays: 'long',
          next: () => {
            setCamera({ asked: true })
            next()
          },
        })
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

  /* ---------- their screen ---------- */

  /** Somebody else wrote what's there. Only they give me orders. */
  const orders = () => line('Something there gave me orders. I only listen to you', { mark: 'lock', stays: 'long' })
  async function keepIt() {
    const mine = show({ is: 'writing', words: 'Keep it' }),
      seen = await mac.ask('pictureWithMarks')
    if (mine !== round.current) return
    if ('why' in seen)
      return line(seen.why === 'closed' ? 'I didn’t keep it' : 'That was another window', {
        acts: [{ says: 'Try again', does: () => void keepIt() }],
        stays: 'long',
      })
    await mac.ask('saveDrawing', await (await asPicture(seen)).arrayBuffer())
    if (mine === round.current)
      line('It’s in your Pictures', {
        mark: 'done',
        acts: [
          {
            says: 'Show me',
            does: () => {
              void mac.ask('showDrawing')
              next()
            },
          },
        ],
        stays: 'long',
      })
  }

  /** They meant something there, and I couldn't look. */
  function notSeen({ unseen, what = '' }: Unseen, words: string, typed: boolean, target?: string) {
    const go = (sees: 'yes' | 'pick') => () => void take(words, { typed, sees, target }),
      write = writeInstead(words, undefined, target)
    const anyway = (how: 'once' | 'always'): Act => ({
      says: how === 'once' ? 'Just this once' : 'Always here',
      does: () => void mac.ask('lookAnyway', how).then(go('yes')),
      aside: how === 'always',
    })
    if (unseen === 'closed') return line('I didn’t look', { acts: [write], stays: 'long' })
    if (unseen === 'ask')
      return line(`Shall I look at ${app.current || 'this window'}?`, {
        acts: [{ says: 'Look', does: go('yes') }, write],
        stays: 'long',
      })
    if (unseen === 'notAllowed')
      return line('I can’t see your screen yet', {
        acts: [
          { says: 'Let me', does: () => void letMe('', go('yes')) },
          { says: 'Show me once', does: go('pick'), aside: true },
          write,
        ],
        stays: 'long',
      })
    if (unseen === 'never')
      return line('You told me never to look', {
        acts: [{ says: 'Change that', does: () => open('/you/sees') }, write],
        stays: 'long',
      })
    if (unseen === 'leftOut')
      return line(`You told me never to look at ${what}`, {
        mark: 'lock',
        acts: [anyway('once'), anyway('always'), write],
        stays: 'long',
      })
    if (unseen === 'private') return line('I never look at banks or passwords', { mark: 'lock', stays: 'long' })
    if (unseen === 'privateWindow') return line('I never look in private windows', { mark: 'lock', stays: 'long' })
    line('I need a picture of it', { acts: [{ says: 'Show it to me', does: go('pick') }, write], stays: 'long' })
  }

  /* ---------- other words in the place of the old ones ---------- */

  /** They're in. How it was before is one press away. Without `asked` they went back themselves. `about`: what they had selected. */
  function changed(made: Made, asked?: string, about_?: Selected) {
    const { note, written } = made,
      { left = [], look: [look] = [] } = written ?? {}
    if (made.old === note.words)
      return meanwhile('It’s already like that', {
        acts: asked === undefined ? [] : [writeInstead(asked)],
        stays: 'long',
      })
    if ((note.body as Body<'note'>).offered)
      return askToSend(
        made,
        `${[look ? `Is “${shortly(look)}” right?` : '', left.length ? `I left out: ${left.join(', ')}.` : ''].filter(Boolean).join(' ') || `${written?.name || 'Changed'}.`}`,
      )
    const acts: Act[] = [
      {
        says: 'What changed',
        does: () => {
          show({ is: 'changes', made, asked: asked ?? '', about: about_ })
        },
        aside: true,
      },
    ]
    if (asked === undefined) acts.push({ says: 'The other one', does: () => void back(note), aside: true })
    else if (hasFirst(note)) acts.push({ says: 'The first one', does: () => void back(note, true), aside: true })
    // "Is this kind?" is easily taken for "make it kinder".
    else if (about_) acts.push({ says: 'Answer instead', does: () => answerInstead(made, asked, about_), aside: true })
    const says = look
        ? `Is “${shortly(look)}” right?`
        : left.length
          ? `I left out: ${left.join(', ')}`
          : written?.name || 'Changed',
      english = written && inEnglish(written)
    meanwhile(english ? `${says}${look ? '' : '.'} ${english}` : says, {
      ...(!look && { mark: 'done' }),
      acts,
      stays: 'long',
    })
  }
  /** They only asked. Their own words go back first. `gone` is there when it was a note of theirs that changed, and otherwise it was only made for this. */
  function answerInstead({ note, gone }: Made, asked: string, about_: Selected) {
    const made = goBack(note)
    if (made)
      void put(made.note.words, {
        goes: 'ours',
        old: made.old,
        after: () => {
          if (gone) void save(made.note).catch(() => {})
          else dropped(made.note)
          void take(asked, { wants: 'answer', about: about_ })
        },
      })
  }
  /** Another version of it, without asking anybody. */
  async function back(note: Made['note'], toTheFirst = false) {
    const made = goBack(note, toTheFirst)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    await put(made.note.words, { goes: 'ours', old: made.old, of: made, after: () => changed(made) })
  }
  /** Their own words again, however often they were changed since. What they signed can still be written, if that's what it was. */
  function mineBack({ note }: Made, asked: string) {
    const made = goBack(note, true)
    if (!made) return next()
    theLast.is(note.id)
    void save(made.note).catch(() => {})
    void put(made.note.words, {
      goes: 'ours',
      old: made.old,
      after: () => meanwhile('Yours is back', { mark: 'done', acts: [writeInstead(asked)], stays: 'long' }),
    })
  }

  /** It's kept first, like everywhere. Then it's written out, and goes into the box. */
  const take = async (
    words: string,
    {
      typed = false,
      signed,
      wants,
      target,
      about: this_ = target ? undefined : about,
      sees,
      isSafe = false,
      as,
    }: {
      target?: string | undefined
      typed?: boolean
      signed?: Signed | undefined
      wants?: ToWrite['wants'] | undefined
      about?: Selected | undefined
      /** They said I may look, or they show it to me. */ sees?: 'yes' | 'pick'
      /** They said it's no emergency. */ isSafe?: boolean
      /** Tried again: what the job was called the first time. */ as?: string | undefined
    } = {},
  ) => {
    toFront.notYet()
    // Before anything else. It needs no internet, and it's kept nowhere.
    const danger = wants || isSafe ? undefined : inDanger(words, toFront.hasAsked())
    if (danger)
      return hang(
        createElement(InDanger, {
          danger,
          isPhone: false,
          notIt: () => void take(words, { typed, signed, sees, target, about: this_, isSafe: true }),
          done: next,
        }),
      )
    if (refusesMemory(words)) return line(NO_SECRETS)
    // "Again" and "slower" are for whoever is signing to them, unless something is on its way out: then "stop" is for that.
    if (
      !wants &&
      !sees &&
      !front.current?.counts &&
      signs.heard(words, { signed, isAbout: Boolean(this_ ?? answered.current) })
    )
      return stay()
    if (signed && !wants && !sees && !front.current && !this_ && (await inserted.command(words, target))) return
    if (!wants && !sees && asksToSign(words)) return signIt(words, this_)
    if (!wants && !sees && asksToDraw(words)) return drawRound()
    const learns = wants || sees ? undefined : asksToShow(words)
    if (learns?.who === 'me') {
      stay()
      return void signs.signTo(withName(learns.words, nameNow(client)))
    }
    // Somebody in front of them wants to see it too, so it's done on the big page.
    if (learns) return open(addressOf('talk', 'show', learns.words))
    if (!wants && !sees && toOffers(words, target)) return
    if (!wants && asksForAnswers(words)) {
      const last = sees ? undefined : lastPicked()
      return void (last ? showOthers(last, target) : offer({ words, typed, sees, target, selection: this_ }))
    }
    // "Send" is for the card that hangs there, and "stop" for the job.
    if (!wants && !sees && toFront.toWhatWaits(words, signed, aside)) return
    const last = lastIn.current,
      job = toFront.forJob(signed, last && Date.now() - last.at < STILL_THERE_MS ? last.words : undefined),
      mine = show({ is: 'writing', words }),
      note = newNote(words),
      isRound = glass.current?.is === 'round'
    // They never drew round anything, or it wasn't about that.
    if (glass.current?.is === 'pen' || (wants === 'words' && isRound)) clearGlass()
    const there = glass.current?.is === 'drawing' ? glass.current : undefined
    const saving = save(note),
      kept = saving.catch(asFault)
    const selected = this_ && wants !== 'words' ? { words: this_.words, canChange: this_.canChange } : undefined
    // An answer takes a moment to think about, and by then the signer is there.
    if (selected || isRound || sees) signs.soon()
    let hasSeen = false,
      hasTried = false
    const look = async (how: 'words' | 'picture') => {
      hasTried = true
      // By now they may be in another app, with another question. This one isn't about that.
      if (mine !== round.current) return CLOSED
      const seen = await mac
        .ask('look', sees === 'pick' ? sees : how === 'words' && sees ? sees : how, target)
        .catch((): Unseen => ({ unseen: 'nothing' }))
      if (mine !== round.current) return CLOSED
      if ('unseen' in seen) return seen
      hasSeen = true
      setNow({ is: 'writing', words, looksAt: app.current })
      return seen
    }
    const commandOnly = typed && !wants
    const made = await make({
      commandOnly,
      client,
      save,
      note,
      signed: words,
      first: saving,
      isWanted: () => mine === round.current,
      begin: job.begin,
      as,
      front: job.front,
      typed: Boolean(typed),
      hasLast: Boolean(lastIn.current),
      ...(wants !== 'words' && { look }),
      isAboutScreen: isRound || sees !== undefined,
      how: {
        ...(typed && { tidy: 'nothing' as const }),
        ...(app.current && { app: app.current }),
        ...(selected && { selected }),
        ...(answered.current && { answered: answered.current }),
        ...(wants && { wants }),
        ...(!wants && job.doing),
        ...((commandOnly || cursor.current === 'nowhere') && !selected && { isReading: true }),
        ...(there && { drawn: inList(there.marks) }),
      },
    })
    // There's nothing to sign back. Somebody else can have the line.
    if (made.written?.is !== 'answer' && !made.job) leavePlace()
    if (mine !== round.current) return
    const { written } = made,
      { is, which, name = '', marks = [], stays } = written ?? {},
      final = made.note.words
    const onIt = (mark: Mark) =>
      mark.words ??
      (made.sees && 'pieces' in made.sees && mark.piece !== undefined ? made.sees.pieces[mark.piece]?.words : undefined)
    // It can have gone while I was looking.
    const drawnBefore = stays && glass.current?.is === 'drawing' ? glass.current : undefined
    // This also takes away the line round what it looked at.
    const { isDrawn, top: moved } = hasSeen
      ? await mac.ask('draw', marks, is === 'draw' ? 'line' : 'card', Boolean(drawnBefore))
      : { isDrawn: false, top: undefined }
    if (moved) setTop(moved)
    if (hasSeen)
      setGlass(
        isDrawn
          ? {
              is: 'drawing',
              marks: [...(drawnBefore?.marks ?? []), ...marks.map((mark) => withItsWords(mark, onIt(mark)))],
              isAsked: is === 'draw' || Boolean(drawnBefore?.isAsked),
            }
          : undefined,
      )
    if (mine !== round.current) return
    if (made.job) {
      doneWith()
      setBegun((all) => [...all, made.job!])
      toFront.putJob(made.job)
      return toFront.showJob(made.job)
    }
    if (made.told) return hang(createElement(Told, { told: made.told, words, gone: made.gone, done: next }))
    // The third time they wanted it like that. It comes after the words are there.
    if (made.learned)
      setTimeout(() => {
        if (mine === round.current) tellsLine(made.learned!)
      }, SAYS_LEARNED_AFTER_MS)
    if (made.note.kind === 'phrase') return hang(createElement(KeptPhrase, { made, signed: words, done: next }))
    if (made.note.kind === 'timer')
      return hang(createElement(Started, { timer: made.note, signed: words, gone: made.gone, done: next }))
    if (made.why && (commandOnly || selected || hasTried || made.notBegun))
      return couldNot(
        made.why,
        made,
        words,
        () => void take(words, { typed, wants, target, about: this_, as: made.notBegun, ...(sees && { sees }) }),
        target,
      )
    if (made.unseen) return notSeen(made.unseen, words, typed, target)
    if (is === 'draw') {
      if (!isDrawn)
        return line('It moved while I was looking', {
          acts: [
            { says: 'Try again', does: () => void take(words, { typed, sees: 'yes', target }) },
            writeInstead(words, undefined, target),
          ],
          stays: 'long',
        })
      if (written!.words) answered.current = { asked: words, said: written!.words }
      const drew: Line = {
        is: 'line',
        says: written!.words,
        mark: 'done',
        acts: [
          { says: 'Keep it', does: () => void keepIt() },
          {
            says: 'Take it away',
            does: () => {
              clearGlass()
              next()
            },
          },
        ],
        stays: 'long',
        next: written!.tried ? orders : next,
      }
      // "No, the other one" can come at once.
      return void show(current.current && !written!.tried ? { is: 'signing', stays: true, under: drew } : drew)
    }
    if (is === 'clear') {
      clearGlass()
      return line('Gone', { mark: 'done' })
    }
    if (is === 'keep') return void keepIt()
    if (is === 'back')
      return line('There’s nothing before this one', {
        acts: [writeInstead(words, made.gone ? undefined : made.note, target)],
        stays: 'long',
      })
    if (is === 'save' || is === 'teach') return learned(made, words)
    if (is === 'answer' || is === 'which') {
      const acts: Act[] =
        is === 'which'
          ? marks.slice(0, THE_ONE.length).map((mark, i) => {
              const its = onIt(mark)
              return {
                says: its ? `${i + 1}. ${shortly(its)}` : String(i + 1),
                does: () => void take(THE_ONE[i]!, { sees: 'yes' }),
              }
            })
          : this_?.canChange && !made.sees
            ? [
                {
                  says: 'Change the words instead',
                  does: () => void take(words, { typed, wants: 'change', target, about: this_ }),
                },
              ]
            : // A question they wanted to ask somebody else is easily taken for one to me.
              made.sees && cursor.current === 'box'
              ? [writeInstead(words, undefined, target)]
              : []
      const answer: Answer = { is: 'answer', asked: words, made, of: this_?.words, acts }
      answered.current = { asked: words, said: written!.english ?? written!.words }
      return void show(current.current ? { is: 'signing', stays: true, under: answer } : answer)
    }
    // Defense at the only boundary that can put these words into another app.
    if (commandOnly) return line('I couldn’t do that. Try asking another way.', { stays: 'long' })
    if (is === 'saved' && which)
      return line('Which one?', {
        acts: which.map((one) => ({ says: nameOf(one, which), does: () => void put(one.words, { target }) })),
        stays: 'long',
      })
    // Taken for one of these two, it may still have been words.
    if (is === 'saved')
      return put(
        written!.words,
        bareName(name) === bareName(words)
          ? { target }
          : { target, after: () => meanwhile(name, { mark: 'done', acts: [writeInstead(words, undefined, target)] }) },
      )
    if (is === 'last')
      return put(theirLast(made.note.id === note.id ? undefined : made.note) ?? final, {
        target,
        after: () => meanwhile('Your last one', { mark: 'done', acts: [writeInstead(words, undefined, target)] }),
      })
    if (is === 'change') {
      // With something selected they can still have meant the last one: "go back to the first one".
      const { old } = made,
        after = () => changed(made, words, old !== undefined && old.trim() === selected?.words ? this_ : undefined)
      if (!selected || old?.trim() !== selected.words) return put(final, { target, goes: 'ours', old, of: made, after })
      if (!selected.canChange)
        return void show({ is: 'waits', words: final, why: this_?.isCut ? 'tooLong' : 'readOnly' })
      if (this_?.hasLink) return void show({ is: 'waits', words: final, why: 'link', old, of: made, after })
      return put(final, { target, goes: 'selected', old, of: made, after })
    }
    // Something there tried to give me orders. What I wrote after reading that goes in when they say so.
    const who = await kept
    if (mine !== round.current) return
    if (written?.tried)
      return void show({
        is: 'waits',
        words: final,
        why: 'orders',
        of: made,
        after: leftToSay({ ...made, written: { ...written, tried: '' } }, who, !typed),
      })
    await put(final, { target, signed, of: made, after: leftToSay(made, who, !typed) })
  }
  /** What was waiting goes in: where they say, or in the place of the old words. */
  const putWaiting = (target?: string) => {
    if (now.is !== 'waits') return
    const goes = now.why === 'link' ? 'selected' : now.why === 'changed' ? 'these' : 'here'
    if (!target && goes === 'here') {
      show({ ...now, copied: false, why: 'nowhere' })
      return
    }
    void put(now.words, { target, goes, old: now.old, of: now.of, after: now.after })
  }

  /** What hangs there to pick from, or the one they picked with something still open in it. It counts for as long as it hangs there. */
  const offered = useRef<{
    target?: string | undefined
    what: ReactNode
    got: Answers
    asked?: ToAnswer | undefined
    was?: Made['note'] | undefined
    fills?: { made: Made; its: string; gap: string }
  }>(undefined)
  /** I asked if I may look by myself. */
  const mayAsk = useRef<Line>(undefined)
  /** Their hands came up in this round, so they're saying something of their own. And it looks by itself right now. */
  const handsIn = useRef(0),
    looksItself = useRef(false)
  /** The same window once more: nobody has to think twice. */
  const before = useRef<{ saw: string; got: Answers }>(undefined)
  /** The line round the window goes, and what was drawn there before stays. */
  const stopsLooking = () => {
    looksItself.current = false
    void mac.ask('draw', [], 'card', glass.current?.is === 'drawing')
  }

  const hangOffers = (got: Answers, asked?: ToAnswer, was?: Made['note'], isByItself = false, target?: string) => {
    const what = createElement(ToPick, {
      got,
      pick: (one: Offered) => pick(one, got, was, target),
      to: (to: string) => void offer({ asked: { ...asked, to }, target }),
      isAgain: Boolean(was),
      isByItself,
      done: next,
      ...(asked && !asked.found && { lookUp: () => void look(asked, target) }),
    })
    offered.current = got.is === 'nothing' ? undefined : { what, got, asked, was, target }
    return what
  }
  /** What's open in them may stand in their apps. Then they're thought of once more. */
  const look = async (asked: ToAnswer, target?: string) => {
    const mine = show({ is: 'writing', words: 'Look in my apps' })
    try {
      const { id, found: comes } = await lookUp(client, asked)
      setBegun((all) => [...all, id])
      toFront.putJob(id)
      if (mine !== round.current) return
      toFront.showJob(id)
      const isStill = round.current,
        found = await comes
      if (found && isStill === round.current) {
        toFront.putJob()
        void offer({ asked: { ...asked, found }, target })
      }
    } catch (error) {
      if (mine === round.current)
        line(IN_SHORT[asFault(error).code] ?? 'That didn’t work', {
          acts: [{ says: 'Try again', does: () => void look(asked, target) }],
          stays: 'long',
        })
    }
  }
  const showOthers = (note: Made['note'], target?: string) => {
    const got = othersOf(note)
    if (got) hang(hangOffers(got, undefined, note, false, target), WHICH)
  }
  function pick(one: Offered, got: Answers, was?: Made['note'], target?: string) {
    const made = asLetter(one, got, was)
    doneWith()
    void save(made.note).catch(() => {})
    land(made, target)
  }
  /** Into the box where they were, or in the place of the one before. With something open in it, they're asked for that first. */
  function land(made: Made, target?: string) {
    const { note, written, old } = made,
      its = written?.english ?? note.words,
      [gap, ...more] = gapsIn({ words: its }),
      got = othersOf(note)
    if (gap) {
      const what = createElement(ToFill, {
        to: toOf(note),
        words: its,
        gaps: [gap, ...more],
        put: (words: string) => void fill(made, its, words, target),
        others: got && (() => showOthers(note, target)),
        done: next,
      })
      offered.current = { what, target, got: got ?? NONE, fills: { made, its, gap } }
      return hang(what)
    }
    offered.current = undefined
    const isIn = old !== undefined && lastIn.current?.words === old
    void put(note.words, {
      target,
      goes: isIn ? 'ours' : 'there',
      ...(isIn && { old }),
      of: made,
      after: () => askToSend(made),
    })
  }
  /** In another language the sentence round it may have to change too, so it's written there anew. */
  async function fill(made: Made, its: string, words: string, target?: string) {
    const { note, old, written } = made,
      { language } = note.body as Body<'note'>
    if (!language) {
      const filled = withWords(note, words, its)
      void save(filled).catch(() => {})
      return land({ note: filled, old, ...(written && { written: { ...written, words } }) }, target)
    }
    const mine = show({ is: 'writing', words }),
      anew = await makeAgain({ client, save, note, from: words, signed: its, how: { tidy: 'little', language } })
    if (mine !== round.current) return
    if (anew.why)
      return line(IN_SHORT[anew.why] ?? 'That didn’t work', {
        acts: [{ says: 'Try again', does: () => void fill(made, its, words, target) }],
        stays: 'long',
      })
    land({ ...anew, old }, target)
  }

  /** It's in the box. The last press is theirs, and "yes" to the card that comes is what presses it. */
  const askToSend = ({ note, written }: Made, says = '') => {
    const to = toOf(note),
      all = [says, written && inEnglish(written), `Send it${to ? ` to ${shortly(to)}` : ''}?`].filter(Boolean).join(' ')
    meanwhile(all, {
      acts: [{ says: 'Press Send', does: () => void ask('Send it.', { typed: note.words, to }) }, ...theOthers(note)],
      stays: 'long',
    })
  }
  /** They were in no box. Whatever that app calls it, the place for their words can be opened for them, and the card is the yes. `isReply`: they or Kakite had looked at a message there. */
  const openPlace = (words: string, note: Made['note'] | undefined, isReply: boolean) => {
    const there = `in ${app.current || 'the window'} in front of me`
    return ask(
      isReply
        ? `Open the reply to this message ${there}, and write my answer there.`
        : `Open the place for these words ${there}, such as a new message, a comment or a note, and write them there.`,
      { picked: words, ...(note && { to: toOf(note) }) },
    )
  }
  const theOthers = (note: Made['note']): Act[] =>
    othersOf(note) ? [{ says: 'The other answers', does: () => showOthers(note), aside: true }] : []
  /** Something for a job of its own, that they pressed. `typed` lies in the box already, and `picked` doesn't. Neither they nor who it's to stand in `words`: a name can say anything. */
  const ask = async (words: string, its: { typed?: string; picked?: string; to?: string | undefined } = {}) => {
    const mine = show({ is: 'writing', words })
    try {
      const id = await begin(client, words, its)
      setBegun((all) => [...all, id])
      toFront.putJob(id)
      if (mine === round.current) toFront.showJob(id)
    } catch (error) {
      const { code } = asFault(error)
      if (mine !== round.current) return
      if (code === 'sign-in-first' || code === 'who-is-this') signIn('Sign in to keep going')()
      else
        line(IN_SHORT[code] ?? 'That didn’t work', {
          acts: [{ says: 'Try again', does: () => void ask(words, its) }],
          stays: 'long',
        })
    }
  }

  /** They asked for it: "what should I say?" */
  const offer = async ({
    asked: from,
    words = WHAT_TO_SAY,
    typed = false,
    sees,
    target,
    selection = target ? undefined : about,
  }: {
    target?: string | undefined
    selection?: Selected | undefined
    asked?: ToAnswer
    words?: string
    typed?: boolean
    sees?: 'yes' | 'pick' | undefined
  } = {}) => {
    const mine = show({ is: 'writing', words })
    let asked = from ?? (selection && { selected: selection.words })
    if (!asked) {
      const first = await lookAt(sees ?? 'words', target),
        seen =
          'unseen' in first && first.unseen === 'picture' && mine === round.current
            ? await lookAt('picture', target)
            : first
      if (mine !== round.current) return
      if ('unseen' in seen) return notSeen(seen, words, typed, target)
      setNow({ is: 'writing', words, looksAt: app.current })
      asked = { sees: seen, app: app.current }
    }
    const got = await answersTo(client, asked).catch(asFault)
    if (mine !== round.current) return
    stopsLooking()
    if (!(got instanceof AFault))
      return hang(hangOffers(got, asked, undefined, false, target), got.is === 'nothing' ? undefined : WHICH)
    if (got.code === 'sign-in-first' || got.code === 'who-is-this') return signIn('Sign in to keep going')()
    line(IN_SHORT[got.code] ?? 'That didn’t work', {
      acts:
        FAULTS[got.code].again || got.code === 'not-written'
          ? [{ says: 'Try again', does: () => void offer({ asked, words, target }) }]
          : [],
      stays: 'long',
    })
  }

  const removeOffer = useEffectEvent(() => {
    if (looksItself.current) stopsLooking()
    mayAsk.current = before.current = undefined
  })
  useEffect(() => {
    if (quiet) removeOffer()
  }, [quiet])
  /** Nobody asked for it. So whatever goes wrong, and when nothing waits for them there, it says nothing. */
  const byItself = async () => {
    const audience = audienceNow()
    if (audience.quiet) return
    const mine = round.current,
      isStill = () => audience === audienceNow() && mine === round.current && handsIn.current !== mine
    // Said now, and not when the page is drawn: it only looks for somebody who's here.
    const [{ when, offers }, isAllowed] = await Promise.all([mac.ask('sees'), mac.ask('types')])
    if (when !== 'always' || !isAllowed || offers === false || !isStill()) return
    if (offers === undefined) {
      if (!cameraNow().yes || !ASKED_TIMES.some((time) => toldOnce(`${OFFERS}${time}`))) return
      mayAsk.current = {
        is: 'line',
        says: 'Shall I offer answers when there’s a message in front of you?',
        acts: [
          { says: 'Yes', does: () => mayOffer(true) },
          { says: 'No', does: () => mayOffer(false) },
        ],
        next,
        stays: 'long',
      }
      mayAsk.current.automatic = true
      return setNow(withUnder(mayAsk.current))
    }
    looksItself.current = true
    const seen = await mac.ask('look', 'itself').catch(() => CLOSED)
    if ('unseen' in seen || !('pieces' in seen) || !isStill()) {
      looksItself.current = false
      return
    }
    const saw = JSON.stringify([app.current, seen.title, seen.pieces.map(({ words, now: its }) => [words, its])]),
      isHere = whileHere(),
      got =
        before.current?.saw === saw
          ? before.current.got
          : await answersTo(client, { sees: seen, app: app.current, byItself: true }).catch(() => undefined)
    // Whoever is here by now may be somebody else.
    if (!isHere() || audience !== audienceNow()) return
    if (got) before.current = { saw, got }
    if (mine === round.current && looksItself.current) stopsLooking()
    if (got && got.is !== 'nothing' && isStill()) {
      setNow(
        withUnder({
          is: 'says',
          automatic: true,
          what: hangOffers(got, { sees: seen, app: app.current }, undefined, true),
          asks: WHICH,
        }),
      )
    }
  }
  const mayOffer = (offers: boolean) => {
    mayAsk.current = undefined
    void mac.ask('setSees', { offers }).then(() => {
      if (offers) void byItself()
    })
    if (offers) next()
    else meanwhile('Okay. Sign “what should I say?” when you want some')
  }

  /** Says whether it was about those. Everything else is an answer of their own. */
  const toOffers = (words: string, pinned?: string) => {
    if ((now.is === 'signing' || now.is === 'typing') && now.under && now.under === mayAsk.current) {
      const isYes = saysYes(words)
      if (isYes || /^no\b/i.test(words.trim())) {
        mayOffer(isYes)
        return true
      }
    }
    const its = offered.current && hung.current?.what === offered.current.what ? offered.current : undefined,
      { fills } = its ?? {},
      isSend = saidToCard(words) === 'send'
    if (!its) return false
    const target = its.target ?? pinned
    if (fills) {
      const to = saidToGap(fills.its, fills.gap, words)
      if (to?.words) void fill(fills.made, fills.its, to.words, target)
      else if (to) aside(createElement(Reply, null, to.says))
      else if (isSend) aside(createElement(Reply, null, saysOpen(fills.gap)))
      else return false
      return true
    }
    const { got, asked, was } = its,
      at = whichOffered(
        words,
        namesOf(got).map((says) => ({ says })),
      )
    if (at === undefined) {
      if (isSend) aside(createElement(Reply, null, 'Pick one first.'))
      return isSend
    }
    if (got.is === 'choose') void offer({ asked: { ...asked, to: got.to[at]! }, target })
    else pick(got.offered[at]!, got, was, target)
    return true
  }
  /** "What should I say?" With one of them in the box, it's about the others. */
  const lastPicked = () => {
    const last = theLast.now()?.id,
      note = things.find(({ id }) => id === last)
    return now.is === 'signing' && now.stays && note && lastIn.current?.words === note.words && othersOf(note)
      ? asChange(note)
      : undefined
  }

  /* ---------- the key, and everything else the Mac says ---------- */

  const seen = ({ cursor: at, app: name, selected }: Where) => {
    app.current = name
    cursor.current = at
    if (at === 'password') password()
    else pointAt(selected)
    return at !== 'password'
  }
  /** A key press is a new question. What's selected then is what it's about, or else what it was about before, if Kakite never left. */
  const come = ({ top: from, ...where }: Tells['start'], what: () => void) => {
    setTop(from)
    dealtWith.current = undefined
    if (seen(where)) what()
  }
  /** Their hands came up, or they're about to type. The words are for wherever they are now. */
  const here = async () => seen(await mac.ask('here'))
  /** The line to type in takes the keyboard, so where they were is looked at first. */
  const type = async (under?: Answer | Line | Says) => {
    if (await here()) show({ is: 'typing', under })
  }

  const secure = () => {
    off(true)
    signs.close()
    clearGlass()
    away()
  }
  const stayOpen = () => {
    if (current.current) current.current.peek = false
  }
  const pin = () => {
    const session = current.current
    const { job, sends, seen: saw, asks } = front.current ?? {}
    const isHere = whileHere()
    handsIn.current = round.current
    stayOpen()
    if (looksItself.current) stopsLooking()
    toFront.holdOn(true)
    if (readingSelection) {
      signs.close()
      reading(false)
    } else signs.holdOn()
    let where: Where | undefined
    const ready = mac
      .ask('here', true)
      .then((found) => {
        if (!session || current.current !== session) return false
        if (!found.target || found.cursor === 'password') {
          secure()
          return false
        }
        where = found
        return true
      })
      .catch(() => {
        if (current.current === session) secure()
        return false
      })
    const deliver = async (words: string, signed: Signed) => {
      if (
        !where ||
        !session ||
        current.current !== session ||
        !isHere() ||
        job !== front.current?.job ||
        sends !== front.current?.sends ||
        saw !== front.current?.seen
      )
        return false
      // A yes to something that isn't there any more is no message for the app they're in.
      if (asks && !asks.isStill() && asks.answers.some(({ hears }) => hears(words))) {
        line('That was over already.')
        return true
      }
      if (/^that[’']?s all[.!]?$/i.test(words.trim())) {
        closeCamera()
        return true
      }
      seen(where)
      await take(words, { signed, target: where.target, about: where.selected })
      return true
    }
    return { ready, deliver }
  }
  const desk = camera && {
    inOrder: true,
    pin,
    hands: () => front.current?.hands?.(),
    signing: setSigning,
    busy: setIsSigning,
    fold,
    small: camera.selected,
    expand: camera.selected && !readingSelection,
    discard: () => camera.discarded,
  }

  const heard = useEffectEvent(<Name extends keyof Tells>(name: Name, what: Tells[Name]) => {
    if (name === 'secure') return secure()
    if (name === 'fold') {
      foldCamera()
      return
    }
    if (name === 'start')
      return come(what as Tells['start'], () => {
        const { selected, peek, example } = what as Tells['start']
        const read = Boolean(selected && !peek)
        inserted.clear()
        current.current = { discarded: false, selected: read, peek: Boolean(peek), example }
        setSession(current.current)
        reading(read)
        if (selected && read) void signs.signTo(selected.words, { isPressed: true })
        // A question or a card hangs there: it stays in sight, and what they sign may be for that.
        const under = now.is === 'says' ? now : now.is === 'signing' && now.under?.is === 'says' ? now.under : undefined
        show(under ? { is: 'signing', stays: true, under } : { is: 'signing', stays: false })
        if (!under && !selected && !peek && !example && cursor.current !== 'password') void byItself()
      })
    if (name === 'chooseBox') {
      if (current.current || now.is === 'says') return void mac.ask('cancelBox')
      const { top: at, missed } = what as Tells['chooseBox']
      setTop(at)
      return line(
        missed ? 'I couldn’t find the box. Click where you type.' : 'Click the box you want me to write in.',
        { stays: 'waits', next: cancelBox, acts: [{ says: 'Cancel', does: cancelBox }] },
      )
    }
    if (name === 'putting' && !current.current) return line('Writing…')
    if (name === 'boxClosed') {
      if (!current.current && now.is === 'line') away()
      return
    }
    if (name === 'placed') {
      if (current.current || now.is !== 'line') return
      const { top: at, id, app: destination } = what as Tells['placed']
      setTop(at)
      const undo = inserted.placed(id)
      return line(quiet ? 'In the box.' : `In ${destination}.`, {
        duration: INSERTION_ACTIONS_MS,
        mark: 'done',
        acts: [{ says: 'Undo', does: () => void undo() }],
      })
    }
    if (name === 'again')
      return come(what as Tells['again'], () => {
        show({ is: 'writing', words: 'The same thing here too' })
        void again((what as Tells['again']).target)
      })
    if (name === 'done') return closeCamera()
    if (name === 'stop') {
      // The pencil goes first. What they were reading stays.
      if (glass.current?.is === 'pen' && now.is !== 'signing') return setGlass(undefined)
      // Something counts down there: Escape takes it back, and it stays.
      if (!press('Escape') || (now.is === 'signing' && !now.under)) return
      return away()
    }
    if (name === 'click') {
      foldCamera()
      const { cursor: at, target } = what as Tells['click']
      if (now.is === 'waits' && now.why === 'nowhere' && at === 'box' && target) putWaiting(target)
      else if (inserted.watch) void inserted.clicked(at === 'box' ? target : undefined)
      return
    }
    if (name === 'letMe') {
      setTop((what as Tells['letMe']).top)
      return void letMe('')
    }
    if (name === 'round') return setGlass({ is: 'round' })
    // "Keep it" makes no sense any more.
    if (name === 'wiped') {
      const wasAsked = glass.current?.is === 'drawing' && glass.current.isAsked
      setGlass(undefined)
      if (wasAsked && now.is === 'line') next()
      // The camera goes on: they may be signing already.
      if (wasAsked && now.is === 'signing' && now.under?.is === 'line') setNow({ ...now, under: undefined })
      return
    }
    if (now.is === 'letMe') {
      const { words, goOn } = now
      if (goOn) return goOn()
      line('Thank you. Go on', {
        mark: 'done',
        next: words ? () => show({ is: 'waits', words, why: 'nowhere' }) : away,
      })
    }
  })
  useEffect(() => {
    void mac.ask('restAt').then((at) => {
      if (!current.current) setTop(at)
    })
    const names = [
      'start',
      'secure',
      'fold',
      'done',
      'stop',
      'again',
      'chooseBox',
      'putting',
      'boxClosed',
      'placed',
      'click',
      'letMe',
      'allowed',
      'wiped',
      'round',
    ] as const
    const stops = names.map((name) => mac.hear(name, (what) => heard(name, what)))
    return () => stops.forEach((stop) => stop())
  }, [])

  const { is } = now
  const state = camera ? 'signing' : is === 'away' ? 'away' : 'there'
  const plainCopy = now.is === 'waits' && now.copied && now.why === 'nowhere'
  const escape =
    signing ||
    (!plainCopy && (now.is === 'signing' ? Boolean(now.under) || !cameraNow().yes : is !== 'away' && is !== 'writing'))
  useEffect(() => {
    void mac.ask('now', state, escape)
  }, [state, escape])
  /** A click says where they go. Selecting old words begins with a click too, so then only the button does it. */
  const needsBox = (now.is === 'waits' && now.why === 'nowhere') || inserted.watch
  const waitsForClick = Boolean(camera) || needsBox
  useEffect(() => {
    if (!waitsForClick) return
    void mac.ask('waitForClick', true, needsBox)
    return () => void mac.ask('waitForClick', false)
  }, [waitsForClick, needsBox])
  useEffect(() => {
    if (is !== 'letMe') return
    return () => void mac.ask('stopAsking')
  }, [is])
  const [editingLink, setEditingLink] = useState(false),
    needsKeyboard = signs.shown?.link?.address ? editingLink : is === 'typing'
  useEffect(() => {
    if (!needsKeyboard) return
    void mac.ask('typing', true)
    return () => void mac.ask('typing', false)
  }, [needsKeyboard])
  const reviewLink = (id: string) => {
    setBegun((all) => [...all, id])
    toFront.putJob(id)
    toFront.showJob(id)
  }

  /** Signed out, maybe in Kakite's own window. What was theirs isn't the next person's to see, or to change. */
  const hasLeft = useEffectEvent(() => {
    off(true)
    void mac.ask('forget')
    void mac.ask('setSees', { offers: undefined })
    untold((what) => what.startsWith(OFFERS))
    mayAsk.current = undefined
    lastIn.current = before.current = offered.current = undefined
    signs.close()
    clearGlass()
    away()
  })
  useEffect(() => whenLeft(() => hasLeft()), [])

  const noPlace = now.is === 'waits' && now.why === 'nowhere' ? now : undefined,
    { of } = noPlace ?? {},
    isReply = Boolean(of && isDraft(of.note) && (of.sees || (of.note.body as Body<'note'>).offered))
  const controls =
    now.is === 'signing' && !now.under && !signing && !signs.shown && !about && !onGlass ? inserted.controls : undefined
  const room = roomFor({
    now,
    isSigning,
    isTaken: Boolean(controls || about || onGlass || camera?.peek || signs.shown),
  })
  return {
    room,
    isSigning,
    controls,
    point: inserted.point,
    place: noPlace && {
      isReply,
      open: () => void openPlace(noPlace.words, of?.note.kind === 'note' ? of.note : undefined, isReply),
    },
    now,
    top,
    setTop,
    desk,
    camera,
    stayOpen,
    closeCamera,
    about: readingSelection ? undefined : about,
    notAbout: doneWith,
    onGlass: onGlass?.is,
    clearGlass,
    away,
    next,
    putWaiting,
    take,
    back,
    mineBack,
    answerInstead,
    show,
    type: (under?: Answer | Line | Says) => {
      signs.holdOn()
      void type(under)
    },
    signs,
    means,
    sendMine,
    stay,
    setEditingLink,
    reviewLink,
    hang,
    inFront,
    toFront,
    theJob,
    begun,
    line,
    open,
  }
}
