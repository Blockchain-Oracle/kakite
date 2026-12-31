// A talk and its words: who said what, what came out of it, and where that was said. It looks the same before it's kept and after.
import { asFault, type Fault } from '@kakite/core/faults'
import {
  agreedForOthers,
  agreedToSign,
  isSameTalk,
  KEPT,
  longIn,
  nameIn,
  saidOf,
  titleIn,
  toDoIn,
  wordsIn,
  YOU,
  type KeptLine,
  type KeptTalk,
} from '@kakite/core/talk/kept'
import { changeOf, MOST_WORDS, newThing, nextOf, type Change } from '@kakite/core/things'
import { ArrowRight, Pencil, Trash2, X } from 'lucide-react'
import { memo, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAudience } from '../look/audience.ts'
import { begin } from '../engine/jobs.ts'
import type { After } from '../engine/kept/talks.ts'
import { useAfters } from '../use/talks.ts'
import { useKnocks, useLinkTalk } from '../use/link.ts'
import { TalkMark } from '../parts/saved-mark.tsx'
import { useTalk } from '../use/room.ts'
import type { Of } from '@kakite/core/kept/kept'
import { useKind, useSave } from '../use/things.ts'
import { notYet, useNote } from '../use/note.ts'
import { useHint, useInFront, type InFront } from '../frame/shape-context.ts'
import { SignIt, SignsContext, SignsItself } from '../frame/signer.tsx'
import { HOW } from '../frame/talk-people.tsx'
import { LOST, Unsure, useNotTaken } from '../frame/talk-words.tsx'
import { useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { Copy } from '../parts/copy.tsx'
import { typeHere } from '../parts/focus.ts'
import { Setting, SwitchSetting } from '../parts/switch.tsx'
import { CloseIt, Window } from '../parts/window.tsx'
import { whatIsWrong } from './library/line.tsx'
import { dayOf, timeOf } from '../parts/when.ts'
import { Back, type From } from './back.tsx'
import { Whom, Whose, type Put } from './kept-who.tsx'
import { useEngine } from '../use/provider.tsx'
import { useMe } from '../use/me.ts'

/* ---------- in the Library ---------- */

export function KeptTalkOpen({ thing, from }: { thing: Of<'talk'>; from: From }) {
  const { go } = useWhere(),
    tell = useNote(),
    save = useSave(),
    { id, saw, kind, words, body, madeAt } = thing
  const send = (change: Change) => void save(change).catch((error) => tell(notYet(error)))
  const remove = () => {
    const gone = changeOf({ id, saw, kind, words: '', body, madeAt, gone: true })
    send(gone)
    go(`/${from}`)
    tell({ words: 'Deleted', undo: () => send(nextOf(gone, { words, body, gone: false })) })
  }
  return (
    <>
      <Back to={from} />
      <KeptPaper
        thing={thing}
        acts={
          <Button look="round" aria-label="Delete" onClick={remove}>
            <Trash2 size={20} aria-hidden />
          </Button>
        }
      />
    </>
  )
}
function KeptPaper({ thing, acts }: { thing: Of<'talk'>; acts?: ReactNode }) {
  const engine = useEngine(),
    tell = useNote(),
    { id, body } = thing
  const change = (to: (now: KeptTalk) => KeptTalk) => engine.talks.putTalk(id, to).catch((error) => tell(notYet(error)))
  const put: Put = (to, says) => {
    void change(to)
    if (says) tell({ words: says, undo: () => void change(() => body) })
  }
  return <Paper id={id} talk={body} put={put} acts={acts} wrong={whatIsWrong(thing)} is="kept" />
}

/* ---------- it's over ---------- */

/** The same words mean the same wherever it's asked. */
const KEEPS =
  /^(?:yes|yeah|yep|(?:yes,? )?(?:please )?(?:keep|save) (?:it|them|this|that|the words|these)(?: please)?)[.!]?$/i
const THROWS =
  /^(?:no|nope|(?:no,? )?(?:please )?(?:throw|delete|forget|drop) (?:it|them|this|that|the words|these)(?: away)?(?: please)?|(?:please )?(?:don[’']t|do not) keep (?:it|them|this|that|the words|these))[.!]?$/i

/** This one is kept or gone. "Every time" goes when the internet is back, or it has to be set again. */
export const notEvery = (why: unknown, go: (path: string) => void) =>
  asFault(why).code === 'no-internet'
    ? { words: asFault(why).says }
    : {
        words: 'I’ll still ask next time. I couldn’t save that',
        act: { says: 'Set it', does: () => go('/you/sounds') },
      }

/** `begins`: how it ended, before the question. `again`: what begins the next one. */
export function AfterTalk({ after, begins, again }: { after: After; begins?: string | undefined; again: ReactNode }) {
  const engine = useEngine(),
    { close: stopSigning } = use(SignsContext),
    { go } = useWhere(),
    tell = useNote(),
    { talk, its, is, id, refused, isUntold, isEvery, isElsewhere, unsafe } = after,
    [isEveryTime, setIsEveryTime] = useState(false),
    thing = useKind('talk').things.find((one) => one.id === id)
  const every = isEveryTime ? (why: unknown) => tell(notEvery(why, go)) : undefined,
    keep = () => {
      void engine.talks.keepIt(after, every)
    },
    drop = () => {
      stopSigning()
      engine.talks.throwAway(after, every)
      tell({ words: 'It’s gone' })
    }
  const put: Put = (to, says) => {
    void engine.talks.putAfter(talk, to)
    if (says) tell({ words: says, undo: () => void engine.talks.putAfter(talk, () => its) })
  }
  const asks: InFront['asks'] =
    is !== 'asked'
      ? undefined
      : {
          isStill: () => engine.talks.isAsked(talk),
          answers: [
            { is: 'keep them', press: 'Keep them', hears: (words) => KEEPS.test(words.trim()), does: keep },
            {
              is: 'throw them away',
              press: 'Throw them away',
              hears: (words) => THROWS.test(words.trim()),
              does: drop,
            },
          ],
        }
  // It goes to our server by itself when it can. Until then it's nowhere but here.
  const isUnsafe = Boolean(unsafe && thing?.waiting)
  return (
    <>
      {(thing || its.lines.length > 0) && (
        <div className="after-talk">
          {thing ? (
            <KeptPaper thing={thing} />
          ) : (
            <Paper id={its.ended} talk={its} put={put} asks={asks} is={is === 'no' ? 'refused' : 'not-kept'} />
          )}
        </div>
      )}
      <div className="talk-over">
        {is === 'asked' ? (
          <>
            <p role="status">
              {begins && `${begins} `}
              <b>Keep the words?</b> If you don’t, they’re gone, and I can’t bring them back.
              {isEvery && !isElsewhere && ' You want every talk kept, but'}
              {isUntold &&
                (isEvery ? ' nobody told them this time, so I ask.' : ' Nobody told them yet that you may keep them.')}
            </p>
            <div className="gap">
              <Button onClick={keep}>Keep them</Button>
              <Button look="plain" onClick={drop}>
                Throw them away
              </Button>
              {again}
            </div>
            {!isEvery && !isElsewhere && (
              <SwitchSetting name="Do this every time" on={isEveryTime} change={setIsEveryTime} />
            )}
          </>
        ) : (
          <>
            <p role="status">
              {begins && `${begins} `}
              {isUnsafe
                ? unsafe!.says
                : is === 'kept'
                  ? 'It’s in your Library.'
                  : is === 'no'
                    ? `${inWords(refused)} asked me not to keep it, so nothing is kept.`
                    : 'I keep no words, the way you wanted. These are gone when you leave this page.'}
            </p>
            <div className="gap">
              {isUnsafe && <Button onClick={() => void engine.talks.keepAgain(after)}>Try again</Button>}
              {again}
              {is === 'kept' && id && (
                <Button look="plain" onClick={() => go(`/library/${id}`)}>
                  Open it
                </Button>
              )}
              {is === 'never' && (
                <Button look="plain" onClick={keep}>
                  Keep this one
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  )
}
const inWords = (names: readonly string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? 'Somebody')

/** Thrown away, or never written down: nothing of it stands here any more. */
export const ItsOver = () => (
  <div className="talk-words">
    <div className="talk-hello">
      <p>It’s over.</p>
    </div>
  </div>
)

/** They went on without an answer. On every other page it's still asked, until they say so. */
export function WordsWait() {
  const { quiet } = useAudience()
  const engine = useEngine(),
    { place } = useWhere(),
    here = useTalk().talk,
    link = useLinkTalk().its?.talk,
    tell = useNote(),
    isAtDoor = useKnocks().length > 0,
    shown = place === 'meetings' ? link : place === 'in-person' ? here : undefined
  const one = useAfters().find(({ is, talk }) => is === 'asked' && talk !== shown)
  // Somebody at the door goes first: they stand there and wait.
  if (quiet || !one || isAtDoor) return null
  return (
    <div className="door-over">
      <div className="at-door words-wait" role="status">
        <span>
          <b>Keep the words?</b>
          <small>
            {titleIn(one.its)}, {timeOf(one.its.ended)}
          </small>
        </span>
        <div className="gap">
          <Button
            onClick={() => {
              void engine.talks.keepIt(one).then((unsafe) => tell({ words: unsafe?.says ?? 'It’s in your Library' }))
            }}
          >
            Keep them
          </Button>
          <Button
            look="plain"
            onClick={() => {
              engine.talks.throwAway(one)
              tell({ words: 'It’s gone' })
            }}
          >
            Throw them away
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ---------- the talk itself ---------- */

/** The whole of what they say, and never a piece of it: "Don't put these on my list" has the same words in it. */
const AGREE =
  /^(?:(?:so|and|ok|okay|please|can you tell me|tell me)[, ]+)*(?:what (?:did|have|do) (?:we|you|they|i) (?:all )?(?:agreed?|promised?|decided?)(?: on| to)?|what (?:was|got) (?:agreed|promised|decided))(?: (?:here|there|in (?:this|that|the) (?:talk|call|meeting)))?[.?!]*$/i
const ON_MY_LIST =
  /^(?:(?:yes|ok|okay|and|please|can you|could you)[, ]+)*(?:put|add) (?:these|them|this|it|that|those)(?: all)? (?:on|to|in) (?:my|the) (?:to[- ]?do )?list(?:,? please)?[.?!]*$/i
const SENDS = /^(?:please )?(?:send|share|copy) (?:it|this|that|them|these|everything)(?: please)?[.!]?$/i
/** What the brain is asked with it. The rest it reads itself. */
const PUT_THESE = 'Put these on my to-do list'

/** `refused`: somebody asked not to be kept. Then nothing is made from it either, and it can't be taken along. */
function Paper({
  id,
  talk,
  put,
  acts,
  wrong,
  asks,
  is,
}: {
  id: string
  talk: KeptTalk
  put: Put
  acts?: ReactNode
  wrong?: string | undefined
  asks?: InFront['asks']
  is: 'kept' | 'not-kept' | 'refused'
}) {
  const engine = useEngine(),
    tell = useNote(),
    save = useSave(),
    { go } = useWhere(),
    { signTo } = use(SignsContext),
    me = useMe().data?.person?.name.trim().split(' ')[0] || 'Me'
  const [isReading, setIsReading] = useState(false),
    [why, setWhy] = useState<Fault>(),
    [who, setWho] = useState<KeptLine>(),
    [lit, setLit] = useState<readonly string[]>([]),
    [isNaming, setIsNaming] = useState(false),
    [isSending, setIsSending] = useState(false),
    /** Found while they look, so it's signed by itself. */ [found, setFound] = useState<string>()
  const { agreed, lines, people, ended, isCut } = talk,
    long = longIn(talk),
    title = titleIn(talk),
    toDo = toDoIn(talk),
    toSign = agreedToSign(talk) || NOTHING_AGREED,
    isOnlyRead = is === 'refused'
  /** How it stands by the time an answer comes. */
  const latest = useRef(talk),
    page = useRef<HTMLElement>(null)
  useNotTaken(page, isOnlyRead)
  useEffect(() => {
    latest.current = talk
  }, [talk])

  const agree = async () => {
    if (isReading) return
    if (agreed) return void signTo(toSign, { isPressed: true, whole: true })
    setIsReading(true)
    setWhy(undefined)
    try {
      const read = latest.current,
        its = await engine.talks.whatWeAgreed(read)
      // Somebody's words were taken out meanwhile, or belong to somebody else. Then it stands on something that isn't so any more, and it's read again.
      if (!isSameTalk(read, latest.current)) {
        const now = latest.current,
          better = await engine.talks.whatWeAgreed(now)
        put((it) => (isSameTalk(it, now) ? { ...it, agreed: better } : it))
        setFound(better.at)
      } else {
        put((it) => (isSameTalk(it, read) ? { ...it, agreed: its } : it))
        setFound(its.at)
      }
    } catch (error) {
      setWhy(asFault(error))
    }
    setIsReading(false)
  }
  const onMyList = async () => {
    try {
      go(`/library/${await begin(engine, PUT_THESE, { selected: toDo.map((words) => `- ${words}`).join('\n') })}`)
    } catch (error) {
      tell({ words: asFault(error).says })
    }
  }
  /** It becomes a letter they see first. Nothing goes out by this. */
  const asLetter = (words: string) => {
    const letter = newThing('note', words, { to: (people.length === 1 && people[0]!.name) || '' })
    void save(letter).catch(() => {})
    go(`/home/${letter.id}`)
  }
  const show = (from: readonly string[]) => {
    setLit(from)
    document.getElementById(idOf(from[0]!))?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }
  useHint(is === 'kept' ? 'Ask about this talk' : undefined)
  useInFront(
    isOnlyRead
      ? undefined
      : {
          said: () => undefined,
          reads: is === 'kept' ? { name: title, words: () => wordsIn(talk, me) } : 'not-kept',
          ...(asks && { asks }),
          heard(said) {
            const words = said.trim()
            if (AGREE.test(words)) {
              void agree()
              return ''
            }
            if (toDo.length > 0 && ON_MY_LIST.test(words)) {
              void onMyList()
              return ''
            }
            if (SENDS.test(words)) {
              setIsSending(true)
              return ''
            }
            return undefined
          },
        },
  )
  const everything = wordsIn(talk, me),
    forOthers = agreedForOthers(talk, me)
  return (
    <article className="after" ref={page} data-unkept={isOnlyRead ? '' : undefined}>
      {isNaming ? (
        <form
          className="field naming"
          onSubmit={(sent) => {
            sent.preventDefault()
            const name = String(new FormData(sent.currentTarget).get('name')).trim()
            setIsNaming(false)
            if (name && name !== title) put((now) => ({ ...now, name: name.slice(0, KEPT.mostName) }), 'Renamed')
          }}
        >
          <input
            name="name"
            aria-label="What it’s called"
            defaultValue={title}
            maxLength={KEPT.mostName}
            autoComplete="off"
            ref={typeHere}
            onKeyDown={({ key }) => {
              if (key === 'Escape') setIsNaming(false)
            }}
          />
          <Button type="submit">Save</Button>
        </form>
      ) : (
        <h1>
          <TalkMark talk={talk} />
          <span dir="auto">{title}</span>
          {!isOnlyRead && (
            <button
              type="button"
              aria-label="Change its name"
              title="Change its name"
              onClick={() => setIsNaming(true)}
            >
              <Pencil size={20} aria-hidden />
            </button>
          )}
        </h1>
      )}
      <p className="soft">
        {dayOf(ended)} at {timeOf(ended)}
        {long && `, ${long}`}
        {wrong && `. ${wrong}`}
        {isCut && '. It was so long that the beginning isn’t here.'}
      </p>

      {agreed && (
        <section className="agreed">
          <h2 className="part">What you agreed</h2>
          {agreed.short && <p dir="auto">{agreed.short}</p>}
          {!agreed.agreed.length && !agreed.promised.length && <p className="soft">{NOTHING_AGREED}</p>}
          {agreed.agreed.length > 0 && (
            <ol>
              {agreed.agreed.map((one, i) => (
                <Found key={i} one={one} talk={talk} show={show} />
              ))}
            </ol>
          )}
          {agreed.promised.length > 0 && (
            <>
              <h2 className="part">Who does what</h2>
              <ol>
                {agreed.promised.map((one, i) => (
                  <Found key={i} one={one} who={one.who} talk={talk} show={show} />
                ))}
              </ol>
            </>
          )}
          {agreed.isCut && <p className="soft">It was too long for one go, so I read the end of it.</p>}
          {found === agreed.at && <SignsItself id={`${id} ${agreed.at}`} words={toSign} asks isExact />}
        </section>
      )}
      {why && (
        <div className="talk-missed" role="status">
          <p>{why.says}</p>
          {why.again && (
            <div className="gap">
              <Button onClick={() => void agree()}>Try again</Button>
            </div>
          )}
          <button type="button" className="shuts" aria-label="Close" onClick={() => setWhy(undefined)}>
            <X size={20} aria-hidden />
          </button>
        </div>
      )}
      {!isOnlyRead && (
        <div className="gap">
          {!agreed && (
            <Button busy={isReading} onClick={() => void agree()}>
              What did we agree?
            </Button>
          )}
          {toDo.length > 0 && <Button onClick={() => void onMyList()}>Put these on my list</Button>}
          {agreed && <SignIt words={toSign} isOnPage />}
          <Button look="plain" onClick={() => setIsSending(true)}>
            Send it
          </Button>
          {acts}
        </div>
      )}

      <h2 className="part">What was said</h2>
      <ol className="said-all">
        {lines.map((line, i) => (
          <Said
            key={line.id}
            line={line}
            talk={talk}
            goesOn={line.who !== undefined && line.who === lines[i - 1]?.who && !line.how}
            isLit={lit.includes(line.id)}
            ask={isOnlyRead ? undefined : setWho}
          />
        ))}
      </ol>

      {who && <Whose line={who} talk={talk} put={put} close={() => setWho(undefined)} />}
      <Window title="What should go along?" open={isSending} close={() => setIsSending(false)}>
        {forOthers && (
          <Takes
            name="What you agreed"
            why="In sentences with names"
            words={`${title}\n\n${forOthers}`}
            send={asLetter}
          />
        )}
        <Takes
          name="Everything that was said"
          why={
            everything.length > MOST_WORDS
              ? 'It’s too long for one letter. Copy it, and put it in a page'
              : `${lines.length === 1 ? '1 sentence' : `${lines.length} sentences`}, with who said it`
          }
          words={everything}
          send={everything.length > MOST_WORDS ? undefined : asLetter}
        />
        <p className="small">You see the letter first. Nothing goes out by this.</p>
        <div className="end">
          <CloseIt says="Not now" />
        </div>
      </Window>
    </article>
  )
}
export const NOTHING_AGREED = 'Nobody agreed on anything in this one.'
const idOf = (line: string) => `said ${line}`
const Takes = ({
  name,
  why,
  words,
  send,
}: {
  name: string
  why: string
  words: string
  send?: ((words: string) => void) | undefined
}) => (
  <Setting name={name} why={why}>
    <span className="gap">
      {send && <Button onClick={() => send(words)}>Send</Button>}
      <Copy className="btn plain" words={words} />
    </span>
  </Setting>
)

/** One thing that came out of it. A press shows where it was said. */
function Found({
  one: { words, from, unsure },
  who,
  talk,
  show,
}: {
  one: NonNullable<KeptTalk['agreed']>['agreed'][number]
  who?: number | undefined
  talk: KeptTalk
  show: (from: readonly string[]) => void
}) {
  // What it isn't sure of is never said without the sentence itself.
  const original = unsure && talk.lines.find(({ id }) => from.includes(id))
  return (
    <li>
      <button type="button" title="Where it was said" onClick={() => show(from)}>
        {who !== undefined && <Whom talk={talk} who={who} />}
        <span dir="auto">
          {words}
          {original && (
            <small>
              Look at this one again. {nameIn(talk, original.who)} said: “{saidOf(original)}”
            </small>
          )}
        </span>
        <ArrowRight size={19} aria-hidden />
      </button>
    </li>
  )
}
const Said = memo(function Said({
  line,
  talk,
  goesOn,
  isLit,
  ask,
}: {
  line: KeptLine
  talk: KeptTalk
  goesOn: boolean
  isLit: boolean
  ask: ((line: KeptLine) => void) | undefined
}) {
  const { id, who, words, english, theirs, how, unsure, lost, cut, at } = line,
    name = nameIn(talk, who),
    /** Stopped in another language, so the English says more than they heard. */ isHalf = Boolean(cut && theirs)
  return (
    <li id={idOf(id)} data-on={goesOn ? '' : undefined} data-lit={isLit ? '' : undefined}>
      {!goesOn ? (
        <Whom talk={talk} who={who} />
      ) : ask ? (
        <button
          type="button"
          className="goes-on"
          aria-label={`${name} said this one too. Put it right`}
          title="Put it right"
          onClick={() => ask(line)}
        />
      ) : (
        <i aria-hidden />
      )}
      <div>
        {goesOn ? (
          <span className="sr">{name}: </span>
        ) : (
          <span className="said-by">
            {!ask || (who === YOU && !talk.people.length) ? (
              <b>{name}</b>
            ) : (
              <button type="button" title="Put it right" onClick={() => ask(line)}>
                {name}
              </button>
            )}
            {how && <i>{HOW[how]}</i>}
          </span>
        )}
        <p dir="auto">
          <Unsure words={isHalf ? theirs! : words} unsure={(unsure ?? []).map((word) => ({ word }))} />
        </p>
        {!isHalf && (english ?? theirs) && (
          <p className="soft" dir="auto">
            {english ?? theirs}
          </p>
        )}
        {lost && <p className="soft">{LOST[lost]}</p>}
        {cut && (
          <p className="soft">It was stopped here, so nobody heard the rest.{isHalf && ` You wrote: “${words}”`}</p>
        )}
      </div>
      <time dateTime={new Date(at).toISOString()}>{timeOf(new Date(at).toISOString())}</time>
    </li>
  )
})
