// What's in front of them, and the few words that are about that: "send", "stop", "undo", or the answer to a question.
// The same in the black shape and in the one over the Mac's screen, so a signed yes is read twice in both.
import { couldBeSend, REREAD_WITHIN_MS, saidToCard } from '@kakite/core/cards'
import { asFault, type Fault } from '@kakite/core/faults'
import {
  asksWhere,
  askedNow,
  canUndo,
  fromOf,
  isOpen,
  MOST_TOLD,
  saidBefore,
  saidToJob,
  saysYes,
  undoTargets,
  type Job,
  type ToJobs,
} from '@kakite/core/jobs'
import { agrees } from '@kakite/core/signing/agree'
import { newNote } from '@kakite/core/things'
import { STILL_THE_LAST_MS } from '@kakite/core/writing'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from 'react'
import { queueReview, resumeReviews } from '../data/letter-reviews.ts'
import { whenLeft, whileHere } from '../data/me.ts'
import { begin, toJobs } from '../data/jobs.ts'
import { asDeleted, isKnownHere, type Making } from '../data/making.ts'
import { toldHere, type InFront as MemoryInFront } from '../data/memory.ts'
import { jobNow, openNow, partsOf, useSave, useThings } from '../data/things.ts'
import { Reply } from '../parts/reply.tsx'
import { JobIn, jobLine, toSign } from './job.tsx'
import { shortly } from './short-name.ts'
import { useNote } from './note.tsx'
import type { InFront, Keep } from './shape-context.ts'
import { Own } from './signer.tsx'
import type { Signed } from './signing/signed.ts'

type Show = (answer: ReactNode) => void
const isAsking = (job: Job | undefined, what: string) => job?.stands === 'asking' && job.question?.says === what

/** What was said last counts most, when all of it is too much. */
const endOf = (words: string) =>
  words.length > MOST_TOLD ? words.slice(words.indexOf('\n', words.length - MOST_TOLD) + 1) : words

/** What they mean by it, if it's about something that waits. Read from signing it may be a little different from the exact words. */
export const saidAbout = (words: string, signed: Signed | undefined, isOver: boolean) => {
  const exactly = saidToCard(words)
  return { what: exactly ?? (signed && !isOver ? saidToCard(words, true) : undefined), exactly: Boolean(exactly) }
}

/** `at`: where they are. A yes only counts there. `say`: puts something on the shape, or takes it away. `aside`: the same about what's in front of them, and that stays where it is. `seen`: how much of these words they'd seen signed when they stopped them. */
export function useFront({
  front,
  at,
  say,
  aside = say,
  keep,
  seen,
}: {
  front: RefObject<InFront | undefined>
  at: string
  say: Show
  aside?: Show
  keep: Keep
  seen: (words: string | undefined) => number | undefined
}) {
  const client = useQueryClient(),
    save = useSave(),
    tell = useNote(),
    here = useRef(at),
    { things, remembered, cards, reviewRecords } = useThings()
  useEffect(() => {
    here.current = at
  }, [at])

  /* ---------- a card ---------- */

  /** A signed yes that's being read again. They began to say something else: then nothing goes out by itself. */
  const surely = useRef<object>(undefined),
    tookBack = useRef(false),
    notYet = () => {
      surely.current = undefined
    }
  /** Taken for a yes or a no. It may still have been a sentence of its own, so that's one press away. */
  const orKeep = (says: string, words: string, signed: Signed | undefined) => (
    <Reply
      done={() => aside(null)}
      more={
        signed && (
          <div className="gap">
            <button type="button" className="dark" onClick={() => void keep(words, { signed, wants: 'words' })}>
              Keep “{shortly(words)}”
            </button>
          </div>
        )
      }
    >
      {says}
    </Reply>
  )

  /** What a signed yes is for. `again`: what the second reading says about it. */
  type Yes = {
    is: string
    press: string
    yes: () => void
    no: () => void
    again: (said: string) => 'yes' | 'no' | undefined
    isStill: () => boolean
    /** It answers a question, so keeping the words of the answer makes no sense. */ isAnswer?: boolean
  }
  /** With something in front of them that waits, these few words are about that and nothing else. */
  const makeSure = async (words: string, signed: Signed, of: Yes, show: Show) => {
    const mine = (surely.current = {}),
      from = here.current,
      close = () => {
        notYet()
        aside(null)
      }
    // Kept at once, like everything they sign. If they walk away now, or sign the next thing, it's still there. Only a clear yes or no takes it away.
    const note = newNote(words),
      saving = save(note).catch(() => {}),
      drop = () => {
        notYet()
        void saving.then(() => save(asDeleted(note))).catch(() => {})
      }
    const no = () => {
        drop()
        of.no()
      },
      kept = () => {
        drop()
        void keep(words, { signed, wants: 'words' })
      }
    const yes = () => {
      drop()
      if (of.isStill()) of.yes()
      else
        aside(
          <Reply done={() => aside(null)}>
            <Own>It changed meanwhile. Look at it once more.</Own>
          </Reply>,
        )
    }
    const ask = (isLooking: boolean) =>
      show(
        <Reply
          small={words}
          done={close}
          more={
            <>
              {isLooking && <p className="fine">I’m making sure. About 15 seconds.</p>}
              <div className="gap">
                <button type="button" className="dark white" onClick={yes}>
                  {of.press}
                </button>
                <button type="button" className="dark" onClick={no}>
                  No
                </button>
                {!of.isAnswer && (
                  <button type="button" className="dark" onClick={kept}>
                    Keep these words
                  </button>
                )}
              </div>
            </>
          }
        >
          Did you sign “{of.is}”?
        </Reply>,
      )
    ask(true)
    const start = Date.now(),
      again = of.again(await signed.makeSure().catch(() => ''))
    if (surely.current !== mine) return
    if (again === 'yes' && Date.now() - start < REREAD_WITHIN_MS && here.current === from && of.isStill()) return yes()
    if (again === 'no') return no()
    notYet()
    ask(false)
  }
  /** Says whether it was about the card. */
  const toCard = (words: string, signed: Signed | undefined, show: Show) => {
    const { sends, confirm, over = false } = front.current ?? {}
    if (signed && confirm) {
      const intent =
        sends !== undefined && couldBeSend(words) ? 'send' : saidToCard(words, true) === 'drop' ? 'drop' : undefined
      if (intent) {
        confirm(intent, signed)
        return true
      }
    }
    const { what, exactly } = saidAbout(words, signed, over),
      says = what && front.current?.said(what)
    if (says === undefined) return false
    show(says && orKeep(says, words, exactly ? undefined : signed))
    return true
  }

  /* ---------- a job ---------- */

  /** The one they looked at last, on the shape or on a page of its own. It may have begun to go on beside it. */
  const lastJob = useRef<string>(undefined),
    [theJob, setTheJob] = useState<string>(),
    putJob = useCallback(
      (id?: string) => {
        lastJob.current = id
        setTheJob(id)
      },
      [setTheJob],
    )
  const jobInFront = () => {
    const job = jobNow(client, front.current?.job ?? lastJob.current)
    return job && (isOpen(job) || front.current?.talks || Date.now() - Date.parse(job.stoodAt) < STILL_THE_LAST_MS)
      ? job
      : undefined
  }
  const showJob = (id: string, asksFrom = false) =>
    say(
      <JobIn
        key={`${id} ${asksFrom}`}
        id={id}
        asksFrom={asksFrom}
        done={() => {
          putJob()
          say(null)
        }}
      />,
    )
  /** It never heard them. Their words lie in the Library until it has. */
  const notThere = (words: string, { says, again }: Fault, go: () => void) => {
    const note = newNote(words),
      saving = save(note).catch(() => {})
    aside(
      <Reply
        small={words}
        done={() => aside(null)}
        more={
          <>
            <p className="fine">I kept your words.</p>
            {again && (
              <div className="gap">
                <button
                  type="button"
                  className="dark white"
                  onClick={() => {
                    void saving.then(() => save(asDeleted(note))).catch(() => {})
                    aside(null)
                    go()
                  }}
                >
                  Try again
                </button>
              </div>
            )}
          </>
        }
      >
        <Own>{says}</Own>
      </Reply>,
    )
  }
  /** What it did, and who that went to. */
  const inFrontOf = (job: Job | undefined): MemoryInFront | undefined =>
    job && {
      job,
      readers: cards
        .filter(({ group }) => group === job.id)
        .flatMap(({ to, app }) => to.map((reader) => ({ reader, app }))),
    }
  /** "Stop" and "undo" are done at once, and while it asks something, whatever they say is the answer. On the page of a talk all of it is for that, but for what needs no thinking. The rest is for the writer to find out. */
  const toJob = (words: string, signed: Signed | undefined, show: Show) => {
    const said = saidToJob(words),
      open = said === 'stop' ? openNow(client) : [],
      job = jobInFront() ?? (open.length === 1 ? open[0] : undefined),
      talks = Boolean(front.current?.talks) && !isKnownHere(things, words),
      what = said === 'undo' && talks && job && !canUndo(job) ? undefined : said
    // "Remember that…", "Forget that", "How did you know that?": what's remembered is on this device. While it asks them something, it's the answer.
    if (
      job?.stands !== 'asking' &&
      toldHere(client, remembered, words, { isSigned: Boolean(signed), front: inFrontOf(job) })
    )
      return false
    // It has ended already. Then they only want it out of the way.
    if (job && what === 'stop' && !isOpen(job)) {
      putJob()
      say(null)
      return true
    }
    // What it's from is known here already. While it asks them something, that's a question back.
    if (job && !isOpen(job) && asksWhere(words) && fromOf(job, saidBefore(job))) {
      showJob(job.id, true)
      return true
    }
    if (!job || !(what === 'stop' ? isOpen(job) : what === 'undo' ? canUndo(job) : talks || job.stands === 'asking'))
      return false
    const targets = what === 'undo' ? undoTargets(job) : []
    if (what === 'undo' && (isOpen(job) || targets.length !== 1)) {
      tell({
        words: isOpen(job)
          ? 'Stop this request first.'
          : targets.length
            ? 'Choose Undo beside the change you mean.'
            : 'There’s nothing to undo in this answer.',
      })
      return true
    }
    const command: ToJobs | undefined =
      what === 'undo' ? { do: what, id: job.id, step: targets[0]!.id } : what ? { do: what, id: job.id } : undefined
    const saw = seen(toSign(job))
    /** `isSure`: read twice, or typed. Everything else they signed is remembered as read once. */
    const answer = (its: string, isSure = !signed) => {
      if (!what && !isSure && signed) filmed(job.id, words, signed)
      const as = crypto.randomUUID(),
        go = () => {
          void toJobs(
            client,
            command ?? {
              do: 'say',
              id: job.id,
              words: its,
              as,
              ...(!isSure && { signed: true }),
              ...(saw !== undefined && { seen: saw }),
            },
          ).catch((error) => {
            const fault = asFault(error)
            if (what) tell({ words: fault.says })
            else notThere(its, fault, go)
          })
          if (front.current?.job !== job.id) showJob(job.id)
          else say(null)
        }
      go()
    }
    // Something really happens after this yes. A no costs nothing.
    const { question } = job,
      [press = 'Yes'] = question?.choices ?? []
    if (signed && !what && question?.may && saysYes(words, press))
      void makeSure(
        words,
        signed,
        {
          is: 'yes',
          press,
          yes: () => answer(press, true),
          no: () => answer('No', true),
          isStill: () => isAsking(jobNow(client, job.id), question.says),
          again: (its) =>
            saysYes(its, press) ? 'yes' : saysYes(its) ? undefined : /^no\b/i.test(its.trim()) ? 'no' : undefined,
        },
        show,
      )
    else answer(words)
    return true
  }
  /** What they signed to begin a job, and to answer it. Something they've said may always go out only goes by itself when a second reading says the same, of every one of them. What they signed on another device can't be read again here, so then it waits for their yes. */
  const films = useRef(new Map<string, { words: string; signed: Signed; same?: Promise<boolean> }[]>()),
    filmed = (id: string, words: string, signed: Signed) => {
      films.current.set(id, [...(films.current.get(id) ?? []), { words, signed }])
    }
  // Only a visible card may run its original sign through the same review
  // and undo window. A film on a different device can never authorize it.
  const started = useRef(new Set<string>()),
    looked = useRef(new Set<string>())
  const firstSeen = useRef(new Map<string, number>()),
    reviewed = useRef(new Set<string>())
  useEffect(
    () =>
      whenLeft(() => {
        started.current.clear()
        looked.current.clear()
        firstSeen.current.clear()
        films.current.clear()
        reviewed.current.clear()
      }),
    [],
  )
  useEffect(() => {
    const forget = () => {
      started.current.clear()
    }
    const hide = () => {
      if (document.hidden) forget()
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('offline', forget)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('offline', forget)
    }
  }, [])
  const reread = useEffectEvent(() => {
    void resumeReviews(client, reviewRecords ?? {})
    const finished = new Set<string>()
    for (const card of cards) {
      const { id, group, always, stands } = card
      if (!group) continue
      const parts = partsOf(client, group)
      const originals = parts.flatMap((part) => films.current.get(part) ?? [])
      if (
        originals.length &&
        !reviewed.current.has(id) &&
        card.does === 'Send' &&
        !card.fixed &&
        !card.here &&
        !card.forgotten &&
        card.attempt === 0
      ) {
        reviewed.current.add(id)
        const clips = Promise.all(
          originals.map(async ({ signed }) => ({ words: signed.words, clips: await signed.clips() })),
        )
        void queueReview(client, card, clips).catch(() => {})
      }
      const job = jobNow(client, group)
      if (
        originals.length &&
        job &&
        job.stands !== 'going' &&
        job.stands !== 'asking' &&
        job.steps.every((step) => !step.card || reviewRecords?.[step.card]) &&
        !cards.some(
          (c) => c.group === group && c.always !== undefined && c.stands === 'waiting' && !looked.current.has(c.id),
        )
      )
        for (const part of parts) finished.add(part)
      if (always === undefined || stands !== 'waiting' || looked.current.has(id) || !started.current.has(group))
        continue
      const first = firstSeen.current.get(id) ?? Date.now()
      firstSeen.current.set(id, first)
      if (card.doubt || Date.now() - first >= REREAD_WITHIN_MS || document.hidden || !navigator.onLine) {
        looked.current.add(id)
        continue
      }
      const all = originals
      if (all.length !== always) continue
      const check = async () => {
        const same = await Promise.all(
          all.map(
            (film) =>
              (film.same ??= film.signed.makeSure().then(
                (said) => agrees(film.words, said),
                () => false,
              )),
          ),
        )
        return same.every(Boolean)
      }
      if (front.current?.automatic?.(id, always ? check : undefined)) looked.current.add(id)
    }
    for (const id of films.current.keys()) {
      const job = jobNow(client, id)
      if (job && !isOpen(job) && !job.steps.some((step) => step.card)) finished.add(id)
    }
    for (const id of finished) films.current.delete(id)
  })
  useEffect(() => {
    reread()
  })
  /** For the writer: what Kakite is doing, and how something new is begun. "No, the other one" is about the one in front. */
  const forJob = (signed?: Signed, typed?: string, fresh = false) => {
    const job = fresh ? undefined : jobInFront(),
      saw = job && seen(toSign(job)),
      file = fresh ? undefined : front.current?.file,
      reads = fresh ? undefined : front.current?.reads,
      begins: Making['begin'] = async (asked, with_) => {
        const hereStill = whileHere()
        const id = await begin(client, asked, {
          ...(typeof reads === 'object' && !with_.selected && { selected: endOf(reads.words()) }),
          ...with_,
          about: job?.id,
          file: file?.id,
          typed,
          seen: saw,
          ...(signed && { signed: true }),
        })
        if (!hereStill()) return id
        started.current.add(id)
        if (signed) filmed(id, asked, signed)
        return id
      }
    const doing = file
      ? {
          asked: file.asked,
          said: `Made the file “${file.name}” for them. It’s in front of them now, to look at and change.`,
        }
      : reads === 'not-kept'
        ? {
            asked: 'What did they say?',
            said: 'A talk of theirs has just ended. They haven’t said yet if its words are kept, so you can’t read them. If they ask about it, tell them: press “Keep them” first, then ask me.',
          }
        : reads
          ? {
              asked: 'What did they say?',
              said: `They’re reading a talk they kept: “${reads.name}”. It’s in front of them now, and they can ask about it.`,
            }
          : job && { asked: askedNow(job), said: jobLine(job) }
    return { doing: doing && { doing }, begin: begins, front: inFrontOf(job) }
  }
  /**
   * Says whether it was about what's in front of them. A card that lies there comes first: "send" is never the answer to a job's question, and while it counts, "stop" is for it.
   * With a card that only waits there's nothing to stop, so then it's for a job that still goes on.
   */
  const toWhatWaits = (words: string, signed: Signed | undefined, show: Show) => {
    if (front.current?.choose?.(words)) return true
    const { seen: isSeen, counts = false } = front.current ?? {},
      job = jobInFront(),
      isCardFirst = counts || tookBack.current || (isSeen !== undefined && !(saidToJob(words) && job && isOpen(job)))
    tookBack.current = false
    const { asks } = front.current ?? {},
      answer = asks?.answers.find(({ hears }) => hears(words))
    if (asks && answer) {
      const { is, press, does, hears, isLight } = answer
      if (signed && !isLight)
        void makeSure(
          words,
          signed,
          {
            is,
            press,
            isAnswer: true,
            isStill: asks.isStill,
            yes: () => {
              does()
              aside(null)
            },
            no: () => aside(null),
            again: (said) => (hears(said) ? 'yes' : undefined),
          },
          show,
        )
      else {
        does()
        show(null)
      }
      return true
    }
    const heard = front.current?.heard?.(words)
    if (heard !== undefined) {
      show(heard && <Reply done={() => aside(null)}>{heard}</Reply>)
      return true
    }
    return isCardFirst
      ? toCard(words, signed, show) || toJob(words, signed, show)
      : toJob(words, signed, show) || toCard(words, signed, show)
  }
  /** They begin to sign or type. What counts down waits for what they have to say, and "stop" is about that then. */
  const holdOn = (camera = false) => {
    if (front.current?.counts) tookBack.current = true
    if (!camera || !front.current?.hands) front.current?.said('hold')
    notYet()
  }
  /** "The police." can be the answer to what it asked them. */
  const hasAsked = () => jobInFront()?.stands === 'asking'
  return { toWhatWaits, holdOn, notYet, orKeep, theJob, putJob, showJob, forJob, hasAsked }
}
