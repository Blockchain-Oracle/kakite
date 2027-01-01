// Something that other people will see. It shows exactly what goes out, to whom and from where, waits for a yes, and then says where it stands until the end.
import { WITH_A_PAGE } from '@kakite/core/apps/sites'
import { whichOffered } from '@kakite/core/asking/answers'
import { gapsIn, isGoing, isOld, isOver, isWaiting, saidToGap } from '@kakite/core/cards/card'
import type { MyCard } from '@kakite/core/kept/kept'
import { dayOf, timeOf } from '@kakite/core/when'
import { Check, ChevronLeft, ExternalLink, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { selection } from '../engine/leaves.ts'
import { Head, LONG_LETTER, Marked, Undo } from './card-head.tsx'
import { SignIt } from './sign-it.tsx'
import { RESTS_MS, useCardClock, useCardKeys, useDoes } from './use-card.tsx'
import { Button } from '../parts/button.tsx'
import { typeHere } from '../parts/focus.ts'
import { More } from '../parts/more.tsx'
import { Choice } from '../parts/pick.tsx'
import { Go, useIsNotch } from '../parts/which-window.tsx'
import { useIsElsewhere } from '../use/jobs.ts'
import { useNote } from '../use/note.ts'
import { CHANGED } from '../use/signer.ts'
import { asCard, isOnlyPressed, isSend, noteOf, onDay, SENDS, stateOf, whyNot } from '@kakite/core/cards/says'
import { DisputedWords } from './dispute.tsx'
import { AsksGap, saysOpen, WithGaps } from './gaps.tsx'
import { useInFront, useSaysHow } from '../frame/shape-context.ts'

/* ---------- one ---------- */

export function CardOpen({ card, from }: { card: MyCard; from: 'home' | 'library' }) {
  const { id, print, words, about, app, link, stands, more, fixed, forGood, answers = [] } = card
  const [changing, setChanging] = useState<string>()
  const key = changing === undefined ? selection([card]) : ''
  const does = useDoes([card], key),
    { busy, approval, view } = does,
    now = useCardClock(isGoing(card)),
    tell = useNote(),
    isNotch = useIsNotch()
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
  /** While something is open, a number on its own is what they put in there. */
  const whichOne = (said: string) =>
    answers.length < 2 || (gap && /^\P{L}*(?:\d+|one|two|three)\P{L}*$/iu.test(said))
      ? undefined
      : whichOffered(said, answers)
  const counting = stands === 'counting' && !view.finishing && (card.until === undefined || card.until > now)
  const canSend = waits && !busy && !rests && !gap
  /** What they're typing goes out as it stands there. Nobody has to keep it first. */
  const pressSend = async () => {
    if (!canSend) return
    const its = changing === undefined ? card : await keep()
    if (!its || (changing !== undefined && gapsIn(its).length)) return
    void does.pressed([its], () => {
      tell()
      void does.yes([its], old)
    })
  }
  const dispute = changing === undefined ? does.question : undefined
  /** One line at the top says where it stands. While it only waits, that's where it goes, and in the window since when. */
  const status = view.paused
      ? (view.status ?? 'Waiting for you')
      : ((isAsked ? view.status : undefined) ?? stateOf(card, now) ?? waitingSince(card)),
    note =
      changing !== undefined
        ? undefined
        : (noteOf(card) ??
          (saw.isOther && waits
            ? 'This changed a moment ago. It’s the new one.'
            : isAsked && old
              ? `You wrote this ${onDay(card.changedAt)}. Still ${isSend(card) ? 'send' : 'do'} it?`
              : undefined))
  useCardKeys(
    counting || Boolean(view.reading || view.paused || view.pressed),
    () => void does.back(),
    canSend && isAsked ? () => void pressSend() : undefined,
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
        <Head card={card} status={status} reading={view.reading} />
        {dispute && stands === 'sent' ? (
          <h2 className="about-line">
            Got “{dispute.first.replace(/\.$/, '')}” at {timeOf(card.stoodAt)}
          </h2>
        ) : (
          about && card.to.length > 0 && !card.asked && !forGood && <h2 className="about-line">{about}</h2>
        )}
        {card.asked && stands !== 'sent' && (
          <p className="theirs" dir="auto">
            {card.asked}
          </p>
        )}
        {note && <p className="to-know">{note}</p>}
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
            onBlur={() => void keep()}
            onKeyDown={(press) => {
              if (press.key === 'Escape') {
                press.preventDefault()
                press.stopPropagation()
                setChanging(undefined)
              }
              if (press.key === 'Enter' && (press.metaKey || press.ctrlKey)) void pressSend()
            }}
          />
        )}
        {changing === undefined && does.ask(card, setMine)}
        {more && <More more={more} />}
        {saw.isOther && waits && changing !== undefined && (
          <p className="soft">It changed somewhere else meanwhile. Your words are still here.</p>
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
        {gap && <AsksGap words={words} gaps={gaps} busy={busy} put={(to, says) => void put(to, says)} />}
        {waits && (
          // A press here doesn't end the typing first, so the button never moves away under it.
          <div
            className="gap approval-actions"
            onPointerDown={(press) => changing !== undefined && press.preventDefault()}
          >
            <Button busy={busy} disabled={rests || Boolean(gap)} onClick={() => void pressSend()}>
              {!isSend(card) && !forGood && <Check size={19} aria-hidden />}
              {card.correctionOf ? 'Send it again' : stands === 'not-sent' ? `${card.does} again` : card.does}
            </Button>
            <SignIt
              words={asCard(card)}
              isOnPage
              byRequest
              mine={{ id: `${id} ${print}`, sends: isSend(card) && !gap, isFixed: fixed }}
            />
            {forGood ? (
              <Button look="plain" disabled={busy} onClick={() => void does.drop(card)}>
                Keep it
              </Button>
            ) : (
              <Button
                look="round"
                aria-label="Throw it away"
                title="Throw it away"
                disabled={busy}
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
/** One from today was made a moment ago, and they know that. */
const waitingSince = ({ madeAt, stands }: MyCard) =>
  isWaiting({ stands }) && dayOf(madeAt) !== 'Today' ? `Waiting since ${onDay(madeAt).replace('on ', '')}` : undefined

/** Nobody knows if it went, and it's never sent twice by itself. So they look there first, and then say what they found. */
function Looks({
  card: { app, logo, link },
  busy,
  found,
}: {
  card: MyCard
  busy: boolean
  found: (what: 'there' | 'not there' | 'whatever') => void
}) {
  const page = isWeb(link) ? link : WITH_A_PAGE.find(({ id }) => id === logo)?.site,
    [looked, setLooked] = useState(!page)
  return (
    <div className="gap approval-actions">
      {looked ? (
        <>
          <Button busy={busy} onClick={() => found('there')}>
            It’s there
          </Button>
          <Button look="plain" disabled={busy} onClick={() => found('not there')}>
            It isn’t
          </Button>
        </>
      ) : (
        <a className="btn" href={page} target="_blank" rel="noreferrer" onClick={() => setLooked(true)}>
          Open {app}
        </a>
      )}
      <Button
        look="round"
        aria-label="Throw it away"
        title="Throw it away"
        disabled={busy}
        onClick={() => found('whatever')}
      >
        <Trash2 size={20} aria-hidden />
      </Button>
    </div>
  )
}

/** It came from an app. Only a real web address is ever opened. */
const isWeb = (link: string | undefined): link is string => link?.startsWith('https://') ?? false
