// Something that other people will see. It shows exactly what goes out, to whom and from where, waits for a yes, and then says where it stands until the end.
import { whichOffered } from '@kakite/core/asking/answers'
import type { Way } from '@kakite/core/cards/tone'
import { whichAnswer } from '@kakite/core/cards/which-answer'
import { gapsIn, isGoing, isOld, isOver, isWaiting, saidToGap } from '@kakite/core/cards/card'
import type { MyCard } from '@kakite/core/kept/kept'
import type { Thread } from '@kakite/core/inbox/thread'
import { timeOf } from '@kakite/core/when'
import { Check, ChevronLeft, ExternalLink, Trash2 } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { selection } from '../engine/leaves.ts'
import { CardHead, Marked, Undo } from './card-head.tsx'
import { DayBeside } from './day-beside.tsx'
import { DayMoved } from './day-moved.tsx'
import { SignIt } from './sign-it.tsx'
import { useCardClock, useCardKeys, useDoes } from './use-card.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { LetterWords } from '../parts/letter-words.tsx'
import { More } from '../parts/more.tsx'
import { Names } from '../parts/names.tsx'
import { Go, useIsNotch } from '../parts/which-window.tsx'
import { useEntered } from '../use/entered.ts'
import { useThings } from '../use/things.ts'
import { useIsElsewhere } from '../use/jobs.ts'
import { useNote } from '../use/note.ts'
import { useFacts } from '../use/now.ts'
import { ONLY_YOU_SEND } from './camera-trouble.tsx'
import { CHANGED } from '../use/signer.ts'
import {
  asCard,
  goesNow,
  howItGoes,
  isOnlyPressed,
  isSend,
  noteOf,
  onDay,
  SENDS,
  stateOf,
  whyNot,
} from '@kakite/core/cards/says'
import { DidYouSend, isWeb, Looks, useAsksIfSent, useLooksThere } from './card-asks.tsx'
import { DisputedWords } from './dispute.tsx'
import { AsksGap, WithGaps } from './gaps.tsx'
import { useRests } from './use-rests.ts'
import { NOT_READ, STILL_WRITTEN, useTone } from './use-tone.tsx'
import { useWordsLeave } from './words-leave.ts'
import { useInFront, useSaysHow } from '../frame/shape-context.ts'

export const ANSWERS = 'What to answer'
/** Only the computer it was signed at can press there. */
const WAITS_THERE = 'This one is waiting on your Mac'

/* ---------- one ---------- */

type Its = {
  card: MyCard
  from: 'home' | 'library'
  /** What it answers, when that's open here. */ thread?: Thread
  /** They pressed yes before it was there, so its five seconds begin at once. Called as soon as they run, or can't. */ starts?:
    | (() => void)
    | undefined
  /** Its day stood there a moment ago. */ isStill?: boolean
}
export function CardOpen({ card, from, thread, starts, isStill = thread !== undefined }: Its) {
  const { id, print, words, about, app, link, stands, more, fixed, forGood, answers = [] } = card
  const [changing, setChanging] = useState<string>()
  const key = changing === undefined ? selection([card]) : ''
  const does = useDoes([card], key),
    { approval, view } = does,
    tone = useTone(card, does.act),
    busy = does.busy || tone.isWriting,
    now = useCardClock(isGoing(card)),
    tell = useNote(),
    isNotch = useIsNotch()
  const isElsewhere = useIsElsewhere(card.here?.device),
    entered = useEntered(thread ? { thread } : card.group ? { job: card.group } : undefined),
    /** They picked these words among others, and what they're about stands beside whoever gets them. */
    isPicked = Boolean(useThings().jobOf(card.group)?.writes)
  const { rests, isOther, setMine } = useRests(card, tone.isFromHere),
    /** So many times it didn't go because something's open in it. */ [refused, setRefused] = useState(0)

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
  const keep = async (): Promise<MyCard | undefined> => {
    const to = changing?.trim()
    let its = card
    if (to && to !== words) {
      setMine(to)
      const [saved] = (await change(to)) ?? []
      if (!saved) return undefined
      its = saved
    }
    setChanging(undefined)
    return its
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
  /** What they're typing stays first, and then it's said in other words. */
  const sayIt = async (way: Way) => {
    approval.stop()
    const its = changing === undefined ? card : await keep()
    if (its) await tone.make(way, its)
  }
  const sayItAsBefore = () => {
    approval.stop()
    setMine(tone.before)
    void tone.back()
  }
  /** While something is open, a number on its own is what they put in there. */
  const whichOne = (said: string) =>
    answers.length < 2 || (gap && /^\P{L}*(?:\d+|one|two|three)\P{L}*$/iu.test(said))
      ? undefined
      : whichOffered(said, answers)
  /** It goes out in a language they may not read, so what it says stands there small. */
  const english = isAsked ? [...answers, ...(card.ways ?? [])].find((one) => one.words === words)?.english : undefined
  /** “Did you send it from there?” */
  const asksIfSent = isAsked && Boolean(card.draft?.isGone)
  const counting = stands === 'counting' && !view.finishing && (card.until === undefined || card.until > now)
  const canSend = waits && !busy && !rests && !gap && !isElsewhere
  const refuse = () => setRefused((times) => times + 1)
  /** What they're typing goes out as it stands there. Nobody has to keep it first. */
  const pressSend = async () => {
    if (gap) return refuse()
    if (!canSend) return
    const its = changing === undefined ? card : await keep()
    if (!its) return
    if (changing !== undefined && gapsIn(its).length) return refuse()
    void does.pressed([its], () => {
      tell()
      void does.yes([its], old)
    })
  }
  const start = useEffectEvent(async () => {
    await does.yes([card], old)
    starts?.()
  })
  const isReady = starts !== undefined && canSend
  useEffect(() => {
    if (!isReady) return
    const timer = setTimeout(start)
    return () => clearTimeout(timer)
  }, [isReady])
  const dispute = changing === undefined ? does.question : undefined
  /** At the notch there's no room for what's done. Something that's still open there stays. */
  const leaves = useWordsLeave(isNotch && stands === 'sent' && !dispute && !card.draft)
  /** One line at the top says where it stands. While it only waits, that's where it goes. */
  const status = view.paused
      ? (view.status ?? 'Waiting for you')
      : ((isAsked ? view.status : undefined) ?? (view.left === undefined ? stateOf(card, now) : goesNow(card))),
    note =
      changing !== undefined
        ? undefined
        : (noteOf(card) ??
          (isOther && waits
            ? 'This changed a moment ago. It’s the new one.'
            : isAsked && old
              ? `You ${isSend(card) ? 'wrote' : 'asked for'} this ${onDay(card.changedAt)}.`
              : undefined))
  useCardKeys(
    counting || Boolean(view.reading || view.paused || view.pressed),
    () => void does.back(),
    canSend && isAsked ? () => void pressSend() : undefined,
  )
  /** Somebody else is at their camera. At the notch it's said there. */
  const isNotTheirs = useFacts().another && isAsked && isSend(card) && !isNotch
  useLooksThere(card)
  const saysIfSent = useAsksIfSent(asksIfSent, {
    found: (what) => void does.act({ do: 'looked', id, found: what }),
    send: () => void pressSend(),
  })
  useSaysHow(isAsked && !asksIfSent && !gap && !isElsewhere && !card.refused && card.does === SENDS)
  useInFront({
    hands: does.hands,
    ...(isAsked && {
      confirm(intent, signed) {
        if (tone.isWriting) return approval.stop(STILL_WRITTEN)
        if (busy || rests) {
          tell({ words: CHANGED })
          return
        }
        if (intent === 'send' && isElsewhere) {
          approval.stop(WAITS_THERE)
          return
        }
        if (intent === 'send' && gap) return refuse()
        if (intent === 'drop' && forGood) {
          tell({ words: isOnlyPressed(card) })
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
    ...saysIfSent,
    ...(isAsked && !gap && { nods: (isSigned: boolean) => approval.stop(howItGoes(card, isSigned)) }),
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
      if (!isAsked && what === 'send') {
        void pressSend()
        return ''
      }
      // “Delete” could mean the message or this card, so for this one nobody guesses.
      if (forGood || (what === 'send' && !isSend(card))) return isOnlyPressed(card)
      if (what === 'send' && isElsewhere) return WAITS_THERE
      if (what === 'send' && gap) {
        refuse()
        return ''
      }
      if (what === 'send' && rests) return CHANGED
      if (what === 'send') yes()
      else void does.drop(card)
      return ''
    },
    ...(isAsked && {
      heard(said: string) {
        if (entered?.heard(said) === '') return ''
        const way = approval.busy() ? undefined : tone.heard(said)
        if (way) {
          if (way === 'not-read') approval.stop(NOT_READ)
          else if (way === 'back') sayItAsBefore()
          else void sayIt(way)
          return ''
        }
        const at = whichOne(said),
          to = at === undefined && gap ? saidToGap(words, gap, said) : undefined
        if (to && !to.words) return to.says
        if (at !== undefined) pick(at)
        else if (to?.words) void put(to.words, to.says)
        else return undefined
        return ''
      },
    }),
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

  const its = (marked?: ReactNode) => (
    <LetterWords
      words={words}
      typed={changing}
      type={(to) => {
        if (changing === undefined) approval.stop()
        setChanging(to)
      }}
      keep={() => void keep()}
      enters={() => void pressSend()}
      isFixed={!isAsked || Boolean(fixed)}
      isBusy={busy}
    >
      {marked}
    </LetterWords>
  )
  if (leaves.isOnlyHead)
    return (
      <article className="letter approval" data-single>
        <CardHead card={card} status={status} />
      </article>
    )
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
        <CardHead
          card={card}
          status={status}
          reading={view.reading}
          where={leaves.who}
          isAbout={isPicked || Boolean(card.asked)}
        />
        {dispute && stands === 'sent' ? (
          <h2 className="about-line">
            Got “{dispute.first.replace(/\.$/, '')}” at {timeOf(card.stoodAt)}
          </h2>
        ) : (
          about && card.to.length > 0 && !card.asked && !isPicked && !forGood && <h2 className="about-line">{about}</h2>
        )}
        {card.asked && stands !== 'sent' && (
          <p className="theirs" dir="auto">
            {card.asked}
          </p>
        )}
        {isAsked &&
          (card.moved ? (
            <DayMoved moved={card.moved} app={card.logo} />
          ) : (
            <DayBeside isStill={isStill} thread={thread} job={card.group} said={words} />
          ))}
        {note && <p className="to-know">{note}</p>}
        {isAsked && answers.length > 1 && (
          <Names
            label={ANSWERS}
            of={answers.map(({ says }) => says)}
            now={whichAnswer(words, answers)}
            pick={pick}
            isBusy={busy}
            hasKeys={changing === undefined}
          />
        )}
        {changing === undefined ? (
          <div className="approval-copy" ref={leaves.words}>
            {its(
              isAsked && !fixed ? (
                dispute || card.correctionOf ? (
                  <DisputedWords words={words} choice={dispute} changed={card.corrected} />
                ) : (
                  (does.swap(card) ?? tone.marks(<WithGaps words={words} gaps={gaps} />))
                )
              ) : dispute ? (
                <DisputedWords words={words} choice={dispute} />
              ) : (
                <Marked card={card} gaps={gaps} now={now} left={view.left} swap={does.swap} />
              ),
            )}
            {counting && <Undo back={() => void does.back()} />}
          </div>
        ) : (
          its()
        )}
        {changing === undefined && does.ask(card, setMine)}
        {more && <More more={more} />}
        {isOther && waits && changing !== undefined && (
          <p className="soft">It changed somewhere else meanwhile. Your words are still here.</p>
        )}
        {/* Where else it lies is for a closer look, in Library. That they wrote in it there is news anywhere. */}
        {card.draft && !asksIfSent && (card.draft.isTheirs || from === 'library') && (isAsked || stands === 'sent') && (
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
        {english && <p className="in-english">{english}</p>}
        {tone.says && (
          <p className="not-in-other-words" role="status">
            {tone.says}
          </p>
        )}
        {gap && (
          <AsksGap words={words} gaps={gaps} busy={busy} put={(to, says) => void put(to, says)} refused={refused} />
        )}
        {isNotTheirs && (
          <p className="gap approval-actions">
            <b className="waits-there">{ONLY_YOU_SEND}</b>
          </p>
        )}
        {asksIfSent && !isNotTheirs && (
          <DidYouSend
            busy={busy}
            yes={() => void does.act({ do: 'looked', id, found: 'there' })}
            send={() => void pressSend()}
            drop={() => void does.drop(card)}
          />
        )}
        {waits && !asksIfSent && !isNotTheirs && (
          // A press here doesn't end the typing first, so the button never moves away under it.
          <div
            className="gap approval-actions"
            onPointerDown={(press) => changing !== undefined && press.preventDefault()}
          >
            {/* They don't want it there. So it's for taking along, until they change something in it. */}
            {isElsewhere ? (
              <>
                <b className="waits-there">{WAITS_THERE}</b>
                <Copy className="btn plain" words={words} isDrawn />
              </>
            ) : card.refused && isSend(card) && changing === undefined ? (
              <Copy className="btn" words={words} />
            ) : (
              <Button busy={does.busy} disabled={rests || tone.isWriting} onClick={() => void pressSend()}>
                {!isSend(card) && !forGood && <Check size={19} aria-hidden />}
                {card.correctionOf ? 'Send it again' : stands === 'not-sent' ? `${card.does} again` : card.does}
              </Button>
            )}
            {!isElsewhere && !dispute && tone.buttons((way) => void sayIt(way), busy)}
            <SignIt
              words={asCard(card)}
              isOnPage
              byRequest
              mine={{ id: `${id} ${print}`, sends: isSend(card) && !gap, isFixed: fixed }}
            />
            {!isElsewhere && tone.arrow(sayItAsBefore, busy)}
            {forGood ? (
              <Button look="plain" disabled={does.busy} onClick={() => void does.drop(card)}>
                Keep it
              </Button>
            ) : (
              <Button
                look="round"
                aria-label="Throw it away"
                title="Throw it away"
                disabled={does.busy}
                onClick={() => void does.drop(card)}
              >
                <Trash2 size={20} aria-hidden />
              </Button>
            )}
          </div>
        )}
        {stands === 'unsure' && (
          <Looks card={card} busy={busy} found={(what) => void does.act({ do: 'looked', id, found: what })} />
        )}
        {stands === 'sent' && isWeb(link) && !isNotch && (
          <div className="gap approval-actions">
            <a className="btn plain" href={link} target="_blank" rel="noreferrer">
              <ExternalLink size={17} aria-hidden />
              Open it
            </a>
          </div>
        )}
      </article>
    </>
  )
}

export type Status = { status?: string | undefined; reading?: boolean | undefined }
