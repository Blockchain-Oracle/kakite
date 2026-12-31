// Something that other people will see. It shows exactly what goes out, to whom and from where, waits for a yes, and then says where it stands until the end.
import { useQueryClient } from '@tanstack/react-query'
import { addressOf } from '@kakite/core/places'
import { answerTo, replaceChoice } from '@kakite/core/signing/disputes'
import { whichOffered } from '@kakite/core/answering'
import { asFault, type FaultCode } from '@kakite/core/faults'
import {
  CHECKING_AFTER_MS,
  gapsIn,
  isGoing,
  isOld,
  isOver,
  isWaiting,
  LEAVES_AFTER_MS,
  saidToCard,
  saidToGap,
  type ToCards,
} from '@kakite/core/cards'
import { Check, ChevronLeft, ExternalLink, Send, Trash2, Undo2, Zap } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react'
import { answerReview } from '../data/letter-reviews.ts'
import { useLeft, useMe, whileHere } from '../data/me.ts'
import { useIsElsewhere } from '../data/jobs.ts'
import { useToCards, type MyCard } from '../data/things.ts'
import { AppMark, PersonMark } from '../parts/app-mark.tsx'
import { Button } from '../parts/button.tsx'
import { typeHere } from '../parts/focus.ts'
import { detailOf, More } from '../parts/more.tsx'
import { SaysSo } from '../parts/says-so.tsx'
import { Choice } from '../parts/pick.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { revision, selection, useApproval } from './approval.ts'
import { useNote } from './note.tsx'
import { AsksGap, saysOpen, WithGaps } from './gaps.tsx'
import { useInFront, useSaysHow, useShape } from './shape-context.ts'
import { CHANGED, SignIt } from './signer.tsx'
import { Disagreement, DisputedWords, useWordChange } from './dispute.tsx'
import { Go, useWhere } from '../parts/which-window.tsx'

/** It changed under their finger. For so long nothing is sent, so they press what they've read. */
const RESTS_MS = 1_200
/** What a card does when nothing else is said. Only this one has a sign the box can show. */
const SENDS = 'Send'
const TICKS_MS = 200,
  LOOKS_AGAIN_MS = 60_000

export const names = ({ to }: Pick<MyCard, 'to'>) => to.map(({ name }) => name).join(to.length > 2 ? ', ' : ' and ')
/** "To Maya", or what it is when it isn't for anybody: "Dinner at Oma's". */
export const titleOf = (card: Pick<MyCard, 'to' | 'about' | 'app'>) =>
  card.to.length ? `To ${names(card)}` : (card.about ?? card.app ?? 'A message')
/** Where it stands, in one line. The same words in a list and on the card. */
export function standsLine(card: MyCard, now = Date.now()) {
  const there = card.here && standsThere(card)
  if (there) return there
  const { stands, app = 'The app', why } = card,
    to = card.to.length ? ` to ${names(card)}` : '',
    at = `${dayOf(card.stoodAt) === 'Today' ? '' : `${dayOf(card.stoodAt)} `}at ${timeOf(card.stoodAt)}`
  const isSent = isSend(card)
  if (stands === 'counting')
    return card.until === undefined ? 'Waiting for confirmation' : isSent ? 'Sending' : 'Doing it'
  if (stands === 'sending')
    return now - (card.since ?? now) > CHECKING_AFTER_MS
      ? `Checking if it ${isSent ? 'went' : 'worked'}`
      : isSent
        ? 'Sending'
        : 'Doing it'
  if (stands === 'sent') return `${isSent ? `Sent${to}` : 'Done'} ${at}`
  if (stands === 'not-sent') return `Not ${isSent ? 'sent' : 'done'}. ${why ?? `${app} didn’t take it.`}`
  if (stands === 'unsure') return `I’m not sure it ${isSent ? 'went' : 'worked'}`
  if (stands === 'left') return `Nobody knows if it ${isSent ? 'went' : 'worked'}`
  return `Not ${isSent ? 'sent' : 'done'} yet${card.draft && !card.draft.isTheirs ? `. Saved in your ${app} drafts` : ''}`
}
/** In an app without a connection nobody gives us a receipt. So it says what was seen in that window, and never "sent". */
function standsThere({ stands, to, app = 'that app', does, stoodAt, why }: MyCard) {
  if (stands === 'sent')
    return does !== SENDS
      ? `Pressed in ${app} at ${timeOf(stoodAt)}`
      : to.length
        ? `It’s in the chat with ${names({ to })}`
        : `It’s in ${app}`
  if (stands === 'sending') return `Pressing it in ${app}`
  return stands === 'unsure' ? (why ?? undefined) : undefined
}

/** Before a yes, all of it: who it's for, what it's about, every word, and everything that goes along. */
const asCard = ({ to, about, words, more = [] }: MyCard) =>
  [
    to.length ? `To ${names({ to })}` : '',
    to.some(({ found }) => found) ? 'This address came from something I read, not from you' : '',
    about,
    words,
    ...more.map(detailOf),
  ]
    .filter(Boolean)
    .map((one) => (/[.!?]$/.test(one!) ? one : `${one}.`))
    .join('\n')
/** A letter is sent. An event is made, and a task is given away. */
export const isSend = ({ does }: Pick<MyCard, 'does'>) => does === SENDS
/** "Send" is a yes to a letter, and to nothing else. Whatever this one does is only done by its own button. */
const isOnlyPressed = ({ does }: Pick<MyCard, 'does'>) => `“Send” is only for messages. For this one, press “${does}”.`

/** They said something to it that can't be done now. This is why. */
function whyNot(cards: MyCard[]) {
  const has = (stands: MyCard['stands']) => cards.some((card) => card.stands === stands)
  if (has('sending')) return 'It’s on its way already.'
  // Beginning to say something takes it back, and they were quicker than our server.
  if (has('counting')) return 'I stopped it while you said that. Say it once more.'
  if (has('unsure')) return 'Look first if it’s there. I won’t send it twice.'
  return cards.length > 1 ? 'That’s all of them.' : `${standsLine(cards[0]!)}.`
}
const isCutOff = (code: FaultCode) => code === 'cant-reach-us' || code === 'no-internet'

/** Moves on by itself, and quickly while something counts. */
function useNow(isMoving: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), isMoving ? TICKS_MS : LOOKS_AGAIN_MS)
    return () => clearInterval(timer)
  }, [isMoving])
  return now
}

/** Everything that can be done with one or more cards. What goes wrong is said at the bottom, and the card shows how it is now. */
function useDoes(cards: MyCard[], key: string, selected = cards) {
  const client = useQueryClient(),
    { go } = useWhere()
  const wordChange = useWordChange()
  const [nudge, hop] = useState(0),
    [deferred, defer] = useState(0)
  const choosing = useRef(false),
    mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const disputed = cards.find(
    (c) => c.doubt && (c.stands === 'sent' || c.stands === 'counting' || selected.includes(c)),
  )
  const question = disputed?.doubt
  const identity = question
    ? JSON.stringify([disputed.id, disputed.print, question.from, question.first, question.other])
    : ''
  const toCards = useToCards(),
    tell = useNote(),
    { keep } = useShape()
  const [busy, setBusy] = useState(false),
    [isFromBefore, setIsFromBefore] = useState(false)
  const approval = useApproval(cards, key, identity)
  const act = async (asked: ToCards) => {
    setBusy(true)
    try {
      return await toCards(asked)
    } catch (error) {
      const { code, says } = asFault(error)
      // This device's clock is wrong, and our server's isn't. So it's asked here too.
      if (code === 'card-old') setIsFromBefore(true)
      // The answer got lost, and perhaps only the answer. Nobody knows then what our server did.
      tell({ words: isCutOff(code) ? 'I can’t reach Kakite right now, so I don’t know if that worked.' : says })
      return undefined
    } finally {
      setBusy(false)
    }
  }
  const yes = (which: MyCard[], old: boolean) => approval.start(which, old, act)
  // Send accepts only the visible reading. Any further question still gates release.
  const pressed = async (which: MyCard[], send: () => void) => {
    if (choosing.current) return
    if (question && disputed && which.includes(disputed)) {
      if (deferred) return
      choosing.current = true
      approval.cancel()
      const accepted = await approval.answer(
        identity,
        (signal) => answerReview(client, disputed, question, undefined, signal),
        key,
      )
      choosing.current = false
      if (!accepted || !mounted.current) return
    }
    send()
  }
  const resolve = async (other: boolean, mine?: (to: string) => void) => {
    if (!disputed || !question || choosing.current || busy || deferred) return
    const card = disputed,
      stillHere = whileHere()
    const sent = card.stands === 'sent',
      counting = card.stands === 'counting'
    if (counting && !approval.owns(card)) {
      tell({ words: 'Stop the countdown first.' })
      return
    }
    choosing.current = true
    let changed: MyCard | undefined
    const save = async () => {
      if (!mounted.current || !stillHere()) return
      const words = replaceChoice(card.words, question)
      if (!sent) {
        mine?.(words)
        wordChange.begin(card.id, words, question)
      }
      const [fresh] =
        (await act(
          sent ? { do: 'correct', ...revision(card), words } : { do: 'clarify', ...revision(card), words, counting },
        )) ?? []
      changed = fresh
      return fresh
    }
    try {
      const accepted = await approval.answer(identity, () =>
        answerReview(
          client,
          card,
          question,
          !other
            ? undefined
            : async () => {
                if (sent) return save()
                await approval.revise(
                  card,
                  save,
                  (fresh) =>
                    void yes(
                      selected.filter(isSend).map((c) => (c.id === card.id ? fresh : c)),
                      isFromBefore || selected.some((c) => isOld(c)),
                    ),
                  selected,
                )
                return changed
              },
        ),
      )
      if (accepted && sent && stillHere() && mounted.current) {
        if (changed) go(addressOf('home', changed.id))
        else if (cards.length === 1) go(addressOf('home'))
      }
    } finally {
      choosing.current = false
    }
  }
  const decide = (mine?: (to: string) => void) => {
    if (!question || !disputed || deferred) return {}
    return {
      seen: key + identity,
      choose(words: string) {
        const answer = answerTo(question, words)
        if (answer) void resolve(answer === 'other', mine)
        else if (saidToCard(words, true)) {
          if ((approval.busy() || disputed?.stands === 'sent') && saidToCard(words, true) === 'send') {
            hop((i) => i + 1)
            return true
          }
          return false
        } else hop((i) => i + 1)
        return true
      },
    }
  }
  const ask = (card: MyCard, mine?: (to: string) => void) =>
    card.id === disputed?.id && question && !deferred ? (
      <Disagreement
        key={identity}
        choice={question}
        sent={card.stands === 'sent'}
        nudge={nudge}
        disabled={busy || (card.stands === 'counting' && !approval.owns(card))}
        press={(other) => void resolve(other, mine)}
      />
    ) : null
  const back = async () => {
    if (approval.busy()) {
      approval.cancel()
      return
    }
    const pending = cards.filter((card) => card.stands === 'counting' && card.until === undefined)
    if (!pending.length || approval.view.finishing) return
    const now = await act({ do: 'stop', cards: pending.map(revision) }),
      [late] = now?.filter(({ stands }) => stands === 'sending' || stands === 'sent') ?? []
    if (late)
      tell({
        words: 'Too late, it’s gone',
        ...(late.to.length && {
          act: {
            says: 'Write “ignore that”',
            does: () => void keep(`Write to ${names(late)}: sorry, please ignore my last message.`),
          },
        }),
      })
  }
  /** They've begun to sign or type. */
  const hold = () => {
    if (approval.busy()) approval.cancel()
    else void back()
  }
  const hands = () => {
    // A different device owns the clock. We can withdraw its exact approval,
    // but cannot safely pause or resume its timer from here.
    if (!approval.busy() && cards.some((c) => c.stands === 'counting')) void back()
    const finish = approval.hold()
    if (!question) defer((n) => n + 1)
    return (words?: string) => {
      if (!question) defer((n) => n - 1)
      finish(words)
    }
  }
  const drop = async (card: MyCard) => {
    approval.stop()
    if (await act({ do: 'drop', id: card.id, attempt: card.attempt }))
      tell({
        words: card.here && !card.fixed ? `Not sent. The words are still in the box in ${card.app}` : 'Thrown away',
        undo: () => void act({ do: 'undrop', id: card.id }),
      })
  }
  return {
    busy,
    isFromBefore,
    act,
    yes,
    pressed,
    back,
    hold,
    hands,
    drop,
    approval,
    view: approval.view,
    ask,
    decide,
    swap: wordChange.show,
    question: !deferred ? question : undefined,
    nudge: () => hop((n) => n + 1),
  }
}

/** Escape takes it back, for as long as it counts. */
function useCardKeys(canUndo: boolean, back: () => void, send?: (() => void) | undefined) {
  const isOn = canUndo || Boolean(send)
  const pressed = useEffectEvent((press: KeyboardEvent) => {
    if (press.defaultPrevented || press.isComposing || press.repeat) return
    if (press.key === 'Escape' && canUndo) {
      press.preventDefault()
      back()
    }
    if (press.key !== 'Enter' || !(press.metaKey || press.ctrlKey) || !send) return
    if (press.target instanceof Element && press.target.closest('textarea,input,[contenteditable=true]')) return
    press.preventDefault()
    send()
  })
  useEffect(() => {
    if (!isOn) return
    const hear = (press: KeyboardEvent) => pressed(press)
    // On the window, so it hears the key before anybody else on the page: the signer goes away on Escape too, and this can't wait.
    window.addEventListener('keydown', hear, { capture: true })
    return () => window.removeEventListener('keydown', hear, { capture: true })
  }, [isOn])
}

/* ---------- one ---------- */

export function CardOpen({ card, from }: { card: MyCard; from: 'home' | 'library' }) {
  const { id, print, words, about, app, account, link, stands, more, fixed, answers = [] } = card
  const [changing, setChanging] = useState<string>()
  const key = changing === undefined ? selection([card]) : ''
  const does = useDoes([card], key),
    { busy, approval, view } = does,
    now = useNow(isGoing(card)),
    tell = useNote()
  const isElsewhere = useIsElsewhere(card.here?.device)
  /** What they've seen, and whether other words came from another device since. */
  const [saw, setSaw] = useState({ print, words, isOther: false }),
    [rests, setRests] = useState(false)
  const [mine, setMine] = useState<string>()
  if (saw.print !== print) {
    const isOther = words !== mine
    setSaw({ print, words, isOther })
    setRests(isOther)
  }
  useEffect(() => {
    if (!rests) return
    const timer = setTimeout(() => setRests(false), RESTS_MS)
    return () => clearTimeout(timer)
  }, [rests])

  const waits = isWaiting(card),
    isAsked = waits && changing === undefined,
    gaps = waits ? gapsIn(card) : [],
    [gap] = isAsked ? gaps : [],
    old = isOld(card, now) || does.isFromBefore,
    yes = () => {
      if (!rests && !busy && !gap) {
        tell()
        void does.yes([card], old)
      }
    }
  const change = (to: string) => {
    approval.stop()
    return does.act({ do: 'change', id, print, words: to })
  }
  /** Only what they typed themselves needs no second look. It stays there until it's really saved. */
  const keep = async () => {
    const to = changing?.trim()
    if (to && to !== words) {
      setMine(to)
      if (!(await change(to))) return
    }
    setChanging(undefined)
  }
  /** What was open is filled in, or left out. It's theirs, so it needs no second look. */
  const put = async (to: string, says: string) => {
    setMine(to)
    const [now_] = (await change(to)) ?? []
    if (now_)
      tell({
        words: says,
        undo: () => {
          setMine(words)
          void does.act({ do: 'change', id, print: now_.print, words })
        },
      })
  }
  /** Another of the answers. What they changed in this one stays in it. */
  const pick = (at: number) => {
    const to = answers[at]?.words
    if (to && to !== words && !busy) {
      tell()
      setMine(to)
      void change(to)
    }
  }
  /** While something is open, a number on its own is what they put in there. */
  const whichOne = (said: string) =>
    answers.length < 2 || (gap && /^\P{L}*(?:\d+|one|two|three)\P{L}*$/iu.test(said))
      ? undefined
      : whichOffered(said, answers)
  const counting = stands === 'counting' && !view.finishing && (card.until === undefined || card.until > now)
  const canSend = isAsked && !busy && !rests && !gap
  const pressSend = () => {
    if (canSend) void does.pressed([card], yes)
  }
  const dispute = changing === undefined ? does.question : undefined
  const status =
    stands === 'counting'
      ? view.paused
        ? (view.status ?? 'Waiting for you')
        : view.left
          ? isSend(card)
            ? 'Sending'
            : 'Doing it'
          : standsLine(card)
      : isAsked
        ? view.status
        : undefined
  useCardKeys(
    counting || Boolean(view.reading || view.paused || view.pressed),
    () => void does.back(),
    canSend ? pressSend : undefined,
  )
  useSaysHow(isAsked && !gap && card.does === SENDS)
  useInFront({
    hands: does.hands,
    ...(isAsked && {
      confirm(intent, signed) {
        if (busy || rests) {
          tell({ words: CHANGED })
          return
        }
        if (intent === 'send' && gap) {
          tell({ words: saysOpen(gap) })
          return
        }
        if (dispute && intent === 'send') does.nudge()
        approval.check(key, intent, signed, intent === 'send' ? yes : () => void does.drop(card))
      },
      automatic(which, check) {
        if (which !== id || !canSend || old || dispute || approval.busy()) return false
        if (check) approval.check(key, 'send', check, yes)
        else yes()
        return true
      },
    }),
    said(what) {
      if (what === 'hold') {
        does.hold()
        return undefined
      }
      if (what === 'back' && (counting || approval.busy())) {
        void does.back()
        return ''
      }
      if (!waits) return whyNot([card])
      if (what === 'back') return 'Nothing’s going out.'
      if (!isAsked) return 'Keep your change first.'
      if (what === 'send' && !isSend(card)) return isOnlyPressed(card)
      if (what === 'send' && gap) return saysOpen(gap)
      if (what === 'send' && rests) return CHANGED
      if (what === 'send') yes()
      else void does.drop(card)
      return ''
    },
    ...(isAsked &&
      (gap || answers.length > 1) && {
        heard(said: string) {
          const at = whichOne(said),
            to = at === undefined && gap ? saidToGap(words, gap, said) : undefined
          if (to && !to.words) return to.says
          if (at !== undefined) pick(at)
          else if (to?.words) void put(to.words, to.says)
          else return undefined
          return ''
        },
      }),
    ...(isAsked && answers.length > 1 && { which: answers.map(({ says }) => says) }),
    ...(isOver(card) && { over: true }),
    ...((counting || view.reading || view.paused || view.pressed) && { counts: true }),
    ...(isAsked && { seen: key, ...(isSend(card) && { sends: key }) }),
    ...(isAsked &&
      !fixed && {
        card: {
          id,
          words,
          change: async (to) => {
            if (!(await change(to))) throw new Error('not changed')
          },
        },
      }),
    ...(changing === undefined && does.decide(setMine)),
  })

  return (
    <>
      {from === 'library' && (
        <header className="head">
          <Go className="back" to={['library']}>
            <ChevronLeft size={20} aria-hidden />
            Library
          </Go>
        </header>
      )}
      <article className="letter approval" data-single data-pressed={view.pressed} data-undo={counting || undefined}>
        <Head
          card={card}
          status={
            status ??
            (from === 'home' && isAsked && stands === 'waiting'
              ? 'Waiting since ' + (dayOf(card.madeAt) === 'Today' ? timeOf(card.madeAt) : onDay(card.madeAt))
              : undefined)
          }
          reading={view.reading}
        />
        {dispute && stands === 'sent' ? (
          <h2 className="about-line">
            Got “{dispute.first.replace(/\.$/, '')}” at {timeOf(card.stoodAt)}
          </h2>
        ) : (
          about && card.to.length > 0 && <h2 className="about-line">{about}</h2>
        )}
        {isAsked && answers.length > 1 && (
          <Choice
            className="which"
            name="What to answer"
            of={answers.map(
              ({ says }, i) =>
                [
                  String(i),
                  <>
                    <b>{i + 1}</b> {says}
                  </>,
                ] as const,
            )}
            now={String(answers.findIndex((one) => one.words === words))}
            change={(to) => pick(Number(to))}
          />
        )}
        {changing === undefined ? (
          <div className="approval-copy">
            {isAsked && !fixed ? (
              <button
                type="button"
                className="exact"
                dir="auto"
                data-long={words.length > LONG_LETTER || undefined}
                title="Change it"
                disabled={busy}
                onClick={() => {
                  approval.stop()
                  setChanging(words)
                }}
              >
                <span className="sr">Change it. </span>
                {dispute || card.correctionOf ? (
                  <DisputedWords words={words} choice={dispute} changed={card.corrected} />
                ) : (
                  (does.swap(card) ?? <WithGaps words={words} gaps={gaps} />)
                )}
              </button>
            ) : (
              <p className="exact" dir="auto" data-long={words.length > LONG_LETTER || undefined}>
                {dispute ? (
                  <DisputedWords words={words} choice={dispute} />
                ) : (
                  <Marked card={card} gaps={gaps} now={now} left={view.left} swap={does.swap} />
                )}
              </p>
            )}
            {counting && <Undo back={() => void does.back()} />}
          </div>
        ) : (
          <textarea
            className="exact"
            aria-label="Change it"
            value={changing}
            ref={typeHere}
            onChange={(typed) => setChanging(typed.target.value)}
            onKeyDown={(press) => {
              if (press.key === 'Escape') {
                press.preventDefault()
                setChanging(undefined)
              }
              if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) void keep()
            }}
          />
        )}
        {changing === undefined && does.ask(card, setMine)}
        {more && <More more={more} />}
        {saw.isOther && waits && (
          <p className="soft">
            {changing === undefined
              ? 'This changed a moment ago. It’s the new one.'
              : 'It changed somewhere else meanwhile. Your words are still here.'}
          </p>
        )}
        {card.draft && (isAsked || stands === 'sent') && (
          <p className="soft">
            {card.draft.isTheirs
              ? `You changed the draft in ${app}, so it’s still there.`
              : `It’s in your ${app} drafts too.`}
            {isWeb(card.draft.link) && (
              <>
                {' '}
                <a className="link" href={card.draft.link} target="_blank" rel="noreferrer">
                  Look at it
                </a>
              </>
            )}
          </p>
        )}
        {isAsked && isElsewhere && (
          <p className="soft">This one is waiting on your computer. It’s pressed there, so be at it.</p>
        )}
        {isAsked && old && (
          <p className="soft">
            You wrote this {onDay(card.changedAt)}. Still {isSend(card) ? 'send' : 'do'} it?
          </p>
        )}
        {stands === 'not-sent' && changing === undefined && (
          <SaysSo>
            <b>{standsLine(card)}</b>
          </SaysSo>
        )}
        {changing !== undefined && (
          <div className="gap">
            {waits && (
              <Button busy={busy} onClick={() => void keep()}>
                Keep this
              </Button>
            )}
            <Button look="plain" onClick={() => setChanging(undefined)}>
              Cancel
            </Button>
          </div>
        )}
        {gap && <AsksGap words={words} gaps={gaps} busy={busy} put={(to, says) => void put(to, says)} />}
        {isAsked && (
          <div className="gap approval-actions">
            <Button busy={busy} disabled={rests || Boolean(gap)} onClick={pressSend}>
              {!isSend(card) && <Check size={19} aria-hidden />}
              {card.correctionOf ? 'Send it again' : stands === 'not-sent' ? `${card.does} again` : card.does}
            </Button>
            <SignIt
              words={asCard(card)}
              isOnPage
              byRequest
              mine={{ id: `${id} ${print}`, sends: isSend(card) && !gap, isFixed: fixed }}
            />
            <Button
              look="round"
              aria-label="Throw it away"
              title="Throw it away"
              disabled={busy}
              onClick={() => void does.drop(card)}
            >
              <Trash2 size={20} aria-hidden />
            </Button>
          </div>
        )}
        {stands === 'sending' && (
          <SaysSo mark={<span className="spinner" aria-hidden />}>
            <b>{standsLine(card, now)}</b>
          </SaysSo>
        )}
        {stands === 'unsure' && (
          <SaysSo
            more={
              <>
                {isWeb(link) && (
                  <a className="dark white" href={link} target="_blank" rel="noreferrer">
                    Look in {app}
                  </a>
                )}
                <button
                  type="button"
                  className="dark"
                  disabled={busy}
                  onClick={() => void does.act({ do: 'looked', id, found: 'there' })}
                >
                  It’s there
                </button>
                <button
                  type="button"
                  className="dark"
                  disabled={busy}
                  onClick={() => void does.act({ do: 'looked', id, found: 'not there' })}
                >
                  It isn’t
                </button>
                <button
                  type="button"
                  className="dark"
                  disabled={busy}
                  onClick={() => void does.act({ do: 'looked', id, found: 'whatever' })}
                >
                  Leave it
                </button>
              </>
            }
          >
            <b>{standsLine(card)}.</b>{' '}
            {card.here
              ? `I pressed it once, and won’t do it twice. Look in ${app} if it’s still in the box.`
              : `${app ?? 'The app'} hasn’t answered. I won’t do it twice. Look there first${account ? `, as ${account}` : ''}.`}
          </SaysSo>
        )}
        {isOver(card) && !dispute && (
          <SaysSo
            mark={stands === 'sent' && <Check size={21} aria-hidden />}
            more={
              stands === 'sent' &&
              isWeb(link) && (
                <a className="dark" href={link} target="_blank" rel="noreferrer">
                  <ExternalLink size={17} aria-hidden />
                  Open it
                </a>
              )
            }
          >
            <b>{standsLine(card)}</b>
          </SaysSo>
        )}
      </article>
    </>
  )
}

type Status = { status?: string | undefined; reading?: boolean | undefined }
const LONG_LETTER = 100
function State({ status, reading }: Status) {
  return (
    <small className="approval-state" role="status">
      <span data-reading={reading}>{status}</span>
    </small>
  )
}
const Head = ({ card, ...status }: { card: MyCard } & Status) => (
  <div className="who" data-checking={Boolean(status.status) || undefined}>
    <CardMark card={card} />
    <span>
      <ForWhom card={card} />
    </span>
    <State {...status} />
  </div>
)
/** Who it's for and where it goes out from, the same wherever a yes can be given. An address that didn't come from them says so. */
function ForWhom({ card }: { card: MyCard }) {
  const { to, app, account } = card,
    from = [app, account && `from ${account}`].filter(Boolean).join(', '),
    found = to.filter((one) => one.found)
  return (
    <>
      <b>{to.length ? names(card) : titleOf(card)}</b>
      {to.some(({ address }) => address) && <small>{to.map(({ address, name }) => address ?? name).join(', ')}</small>}
      {from && <small>{from}</small>}
      {found.length > 0 && (
        <small className="found">
          {found.length === to.length ? 'This address' : names({ to: found })} came from something I read, not from you.
        </small>
      )}
    </>
  )
}
export const CardMark = ({ card }: { card: MyCard }) =>
  card.to[0] ? (
    <PersonMark name={card.to[0].name} logo={card.logo} />
  ) : card.logo ? (
    <AppMark app={card.logo} name={card.app ?? ''} />
  ) : (
    <span className="mark">{isSend(card) ? <Send size={20} aria-hidden /> : <Zap size={20} aria-hidden />}</span>
  )

// A sliced inline background follows the text through wrapping and font
// changes. Its right edge stays put as the line recedes from the first word.
function Marked({
  card,
  gaps,
  now,
  left,
  swap,
}: {
  card: MyCard
  gaps: string[]
  now: number
  left: number | undefined
  swap: ReturnType<typeof useWordChange>['show']
}) {
  const changed = swap(card)
  const remaining = left ?? (card.until !== undefined ? Math.min(LEAVES_AFTER_MS, card.until - now) : 0)
  if (card.stands !== 'counting' || remaining <= 0) return changed ?? <WithGaps words={card.words} gaps={gaps} />
  return (
    <span
      className="approval-line"
      style={{ '--remaining': `${(remaining / LEAVES_AFTER_MS) * 100}%` } as CSSProperties}
    >
      {changed ?? card.words}
    </span>
  )
}

function Undo({ back }: { back: () => void }) {
  return (
    <button type="button" className="approval-undo" title="Undo" aria-label="Undo" onClick={back}>
      <Undo2 size={23} aria-hidden />
    </button>
  )
}

/* ---------- several things of one job, with one yes ---------- */

export function CardsOpen({ cards }: { cards: MyCard[] }) {
  const counting = cards.filter(({ stands }) => stands === 'counting'),
    now = useNow(cards.some(isGoing))
  // Only exclusions survive opening one member and coming back. Neither
  // the yes nor its countdown can be reconstructed from this session key.
  const client = useQueryClient(),
    group = cards[0]!.group ?? cards[0]!.id
  const excluded = ['excluded', useLeft(), useMe().data?.person?.id, group] as const
  const [off, changeOff] = useState(() => client.getQueryData<string[]>(excluded) ?? [])
  const setOff = (list: string[]) => {
    client.setQueryData(excluded, list)
    changeOff(list)
  }
  const waits = cards.filter(isWaiting),
    picked = waits.filter((card) => !off.includes(card.id) && !gapsIn(card).length)
  const key = selection(picked),
    does = useDoes(cards, key, picked),
    { view, approval } = does
  const prints = selection(waits),
    [saw, setSaw] = useState(prints),
    [rests, setRests] = useState(false)
  if (saw !== prints) {
    setSaw(prints)
    setRests(true)
  }
  useEffect(() => {
    if (!rests) return
    const timer = setTimeout(() => setRests(false), RESTS_MS)
    return () => clearTimeout(timer)
  }, [rests])
  const yes = (which = picked) => {
    if (which.length && !rests && !does.busy)
      void does.yes(which, does.isFromBefore || which.some((card) => isOld(card, now)))
  }
  /** What the word "send" covers, signed or typed. The others wait for the button. */
  const letters = picked.filter(isSend)
  const isGoingOut = cards.some(isGoing),
    isAsked = waits.length > 0 && !counting.length,
    [first = waits[0]] = picked,
    doesWhat = picked.every((card) => card.does === first?.does) ? (first?.does ?? SENDS) : 'Do all'
  const canUndo = counting.some((c) => c.until === undefined || c.until > now) && !view.finishing
  const press = () => {
    if (!rests && !does.busy) void does.pressed(picked, yes)
  }
  useCardKeys(
    canUndo || Boolean(view.reading || view.paused || view.pressed),
    () => void does.back(),
    isAsked && picked.length ? press : undefined,
  )
  useSaysHow(isAsked && doesWhat === SENDS)
  useInFront({
    hands: does.hands,
    ...(isAsked && {
      confirm(intent, signed) {
        if (intent === 'drop') {
          does.hold()
          return
        }
        if (!rests && !does.busy && letters.length) approval.check(key, intent, signed, () => yes(letters))
      },
    }),
    said(what) {
      if (what === 'hold') {
        does.hold()
        return undefined
      }
      if (what === 'back' && (canUndo || approval.busy())) {
        void does.back()
        return ''
      }
      if (!isAsked || (what === 'back' && isGoingOut)) return whyNot(cards)
      if (what === 'back') return 'Nothing’s going out.'
      if (what === 'drop') return 'Open the one you mean first.'
      if (rests) return CHANGED
      yes(letters)
      return letters.length
        ? ''
        : first && picked.length
          ? isOnlyPressed({ does: doesWhat })
          : 'You’ve ticked none of them.'
    },
    ...(cards.every(isOver) && { over: true }),
    ...((canUndo || view.reading || view.paused || view.pressed) && { counts: true }),
    ...(isAsked && { seen: key }),
    ...(isAsked && letters.length > 0 && { sends: selection(letters) }),
    ...does.decide(),
  })
  return (
    <>
      <article className="letter approval" data-pressed={view.pressed}>
        <h1>
          {isGoingOut
            ? 'On their way'
            : !waits.length
              ? 'That’s all of them'
              : waits.length < cards.length
                ? `${inWords(waits.length)} still wait${waits.length === 1 ? 's' : ''}`
                : `${inWords(waits.length)} things go out. All of them?`}
        </h1>
        <ul className="several">
          {cards.map((card) => {
            const { id } = card,
              waiting = isWaiting(card),
              gaps = waiting ? gapsIn(card) : [],
              isPicked = !off.includes(id) && !gaps.length
            return (
              <li key={id}>
                <label>
                  <CardMark card={card} />
                  <span>
                    <ForWhom card={card} />
                    {card.about && card.to.length > 0 && <b className="about">{card.about}</b>}
                    <span className="exact" dir="auto">
                      {does.question && does.question === card.doubt ? (
                        <DisputedWords words={card.words} choice={card.doubt} />
                      ) : (
                        <Marked card={card} gaps={gaps} now={now} left={view.left} swap={does.swap} />
                      )}
                    </span>
                    {card.more && <More more={card.more} />}
                    {(!waiting || card.stands === 'not-sent') && card.stands !== 'counting' && (
                      <small>{standsLine(card, now)}</small>
                    )}
                    {waiting && isOld(card, now) && <small>You wrote this {onDay(card.changedAt)}.</small>}
                  </span>
                  {waiting && (
                    <input
                      type="checkbox"
                      checked={isPicked}
                      disabled={gaps.length > 0}
                      onChange={() => {
                        approval.stop()
                        setOff(isPicked ? [...off, id] : off.filter((one) => one !== id))
                      }}
                    />
                  )}
                </label>
                {does.ask(card)}
                {card.stands !== 'counting' && (
                  <Go className="link" to={['home', id, 'only']}>
                    {gaps.length ? 'Fill it in first' : waiting ? 'Change it' : 'Open'}
                  </Go>
                )}
              </li>
            )
          })}
        </ul>
        {canUndo && (
          <div className="approval-copy">
            <State
              status={
                view.paused ? (view.status ?? 'Waiting for you') : view.left ? 'Sending' : 'Waiting for confirmation'
              }
            />
            <Undo back={() => void does.back()} />
          </div>
        )}
        {isAsked && (
          <div className="gap approval-actions">
            <Button busy={does.busy} disabled={rests || !picked.length} onClick={press}>
              {doesWhat !== SENDS && <Check size={19} aria-hidden />}
              {doesWhat}
              {picked.length > 0 && ` ${picked.length}`}
            </Button>
            <State status={view.status} reading={view.reading} />
            {picked.length > 0 && (
              <SignIt
                words={picked.map(asCard).join('\n')}
                isOnPage
                byRequest
                mine={{ id: picked.map(({ id, print }) => `${id} ${print}`).join(), isFixed: true }}
              />
            )}
          </div>
        )}
      </article>
    </>
  )
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const inWords = (count: number) => WORDS[count] ?? String(count)
const onDay = (iso: string) => {
  const day = dayOf(iso)
  return day === 'Today' ? `at ${timeOf(iso)}` : day === 'Yesterday' ? 'yesterday' : `on ${day}`
}
/** It came from an app. Only a real web address is ever opened. */
const isWeb = (link: string | undefined): link is string => link?.startsWith('https://') ?? false
