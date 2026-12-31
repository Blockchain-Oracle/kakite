// What you just signed or typed. It's kept already, and here it becomes what you meant. Your own words are always one press away.
import { asFault, FAULTS } from '@kakite/core/faults'
import type { Person } from '@kakite/core/me'
import { FREE_BEFORE_SIGN_IN } from '@kakite/core/limits'
import type { Answers } from '@kakite/core/answering'
import { bareName, nextOf, type Body, type Change } from '@kakite/core/things'
import { asWritten, nameOf, shortly } from './short-name.ts'
import { LetterEditor } from './letter-editor.tsx'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { type Gave } from '../engine/give-out.ts'
import { bringBack, type Made } from '../data/making.ts'
import { useSave } from '../use/things.ts'
import { Copy } from '../parts/copy.tsx'
import { Reply } from '../parts/reply.tsx'
import { JobIn } from './job.tsx'
import { useNote } from '../use/note.ts'
import { isAboutPicture, Seen } from './seen.tsx'
import { Told, useTellsLine } from './remembered.tsx'
import { TimerIn } from './timers.tsx'
import { type Keep } from './shape-context.ts'
import { Own } from '../moments/sign-it.tsx'
import type { Signed } from '../engine/signed.ts'
import { Go } from '../parts/which-window.tsx'
import { useMe } from '../use/me.ts'
import { useEngine } from '../use/provider.tsx'

export type ResultProps = {
  visible: (note: Change) => void
  note: Change
  /** They said "as a voice message". */ asVoice?: boolean
  /** What else it could have said, to pick from again. */ others?: (now: Change, got: Answers) => void
  /** Typed, and not signed. */ typed: boolean
  /** They said "send", and this came of it. */ gave?: Gave
  making: Promise<Made>
  signed?: Signed | undefined
  person: Person | undefined
  /** There was a picture, and it was about that. */ hadPicture: boolean
  enter: () => void
  keep: Keep
  /** What they signed was taken for "send", and may have been a sentence of its own. */ said?: {
    words: string
    signed: Signed
  }
  /** It was about the card in front of them, and that gets these words now. */ changeCard?: (
    to: string,
  ) => Promise<void>
  /** Something waited for a yes, and these few words may have been it. */ meantSend?: (() => void) | undefined
  done: () => void
}

export function WrittenResult(props: ResultProps) {
  const engine = useEngine()
  const { note, typed, making, signed, person, hadPicture, enter, keep, done } = props
  const [made, setMade] = useState<Made>()
  const tellsLine = useTellsLine(),
    settled = useEffectEvent((what: Made) => {
      setMade(what)
      if (what.learned) tellsLine(what.learned)
    })
  useEffect(() => {
    void making.then(settled)
  }, [making])

  // Signed in meanwhile, and there's nothing to say about it any more.
  const { data: me } = useMe(),
    isGuest = Boolean(person?.guest && me?.person?.guest),
    left = isGuest ? FREE_BEFORE_SIGN_IN - person!.worked : 0
  const [asks, setAsks] = useState(() => Boolean(signed) && engine.camera.asksHand())
  const is = made?.written?.is,
    isAbout = made && isAboutPicture(made, hadPicture),
    toSignIn = (
      <button type="button" className="link" onClick={enter}>
        Sign in
      </button>
    )
  const after = (
    <>
      {made && asks && <WhichHand done={() => setAsks(false)} />}
      {isGuest && made && !asks && (isAbout ? left <= 1 : left > 0) && (
        <div className="reply after">
          <p className="fine">
            {left === 1 ? (
              isAbout ? (
                'One more, and then sign in to go on.'
              ) : (
                'One more, and then sign in to keep them.'
              )
            ) : (
              <>
                {toSignIn} {isAbout ? 'to go on.' : 'to keep it on every device.'}
              </>
            )}
          </p>
        </div>
      )}
    </>
  )
  if (made?.job)
    return (
      <JobIn id={made.job} done={done}>
        {after}
      </JobIn>
    )
  if (
    made &&
    !made.told &&
    made.note.kind !== 'timer' &&
    made.note.kind !== 'phrase' &&
    !made.notBegun &&
    !made.ofCard &&
    !isAbout &&
    is !== 'saved' &&
    is !== 'save' &&
    is !== 'teach'
  ) {
    return <LetterEditor {...props} made={made} after={after} />
  }
  return (
    <>
      {!made && (
        <Reply small={typed ? 'Kept' : 'Writing it'} done={done}>
          <span className="fixes still">{note.words}</span>
        </Reply>
      )}
      {made &&
        (made.told ? (
          <Told told={made.told} words={note.words} gone={made.gone} done={done} />
        ) : made.note.kind === 'timer' ? (
          <Started timer={made.note} signed={note.words} gone={made.gone} done={done} />
        ) : made.note.kind === 'phrase' ? (
          <KeptPhrase made={made} signed={note.words} done={done} />
        ) : made.notBegun ? (
          <NotBegun why={made.why!} as={made.notBegun} note={note} typed={typed} keep={keep} done={done} />
        ) : made.ofCard ? (
          <OfCard made={made} note={note} changeCard={props.changeCard} done={done} />
        ) : isAbout ? (
          <Seen made={made} asked={note.words} keep={keep} done={done} />
        ) : is === 'saved' ? (
          <Saved made={made} note={note} done={done} />
        ) : (
          <Learned made={made} signed={note.words} done={done} />
        ))}
      {after}
    </>
  )
}

export function Started({
  timer,
  signed,
  gone,
  done,
}: {
  timer: Change
  signed: string
  gone: Change | undefined
  done: () => void
}) {
  const save = useSave(),
    tell = useNote()
  const undo = () => {
    for (const change of [nextOf(timer, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])])
      void save(change).catch((error) => tell({ words: asFault(error).says }))
    done()
  }
  return (
    <Reply
      small={timer.words ? asWritten(timer.words) : 'Your timer'}
      done={done}
      more={
        <div className="gap">
          <button type="button" className="dark white" onClick={done}>
            Good
          </button>
          <button type="button" className="dark" onClick={undo}>
            Not a timer
          </button>
        </div>
      }
    >
      <TimerIn id={timer.id} />
    </Reply>
  )
}

/** Something to say when they're out. */
export function KeptPhrase({
  made: { note, was, gone },
  signed,
  done,
}: {
  made: Pick<Made, 'note' | 'was' | 'gone'>
  signed: string
  done: () => void
}) {
  const save = useSave(),
    tell = useNote()
  const undo = () => {
    for (const change of [nextOf(note, { gone: true }), ...(gone ? [bringBack(gone, signed)] : [])])
      void save(change).catch((error) => tell({ words: asFault(error).says }))
    done()
  }
  return (
    <Reply
      small={was ? 'You have this one already' : 'Ready for when you’re out'}
      done={done}
      more={
        <div className="gap">
          <button type="button" className="dark white" onClick={done}>
            Good
          </button>
          <Go className="dark" to={['in-person', 'phrases']} onClick={done}>
            All your phrases
          </Go>
          {!was && (
            <button type="button" className="dark" onClick={undo}>
              Undo
            </button>
          )}
        </div>
      }
    >
      <span className="fixes">{note.words}</span>
    </Reply>
  )
}

/** It couldn't be begun. Their words are kept, so nothing has to be signed twice. */
function NotBegun({
  why,
  as,
  note,
  typed,
  keep,
  done,
}: Pick<ResultProps, 'note' | 'typed' | 'keep' | 'done'> & { why: NonNullable<Made['why']>; as: string }) {
  const save = useSave(),
    again = () => {
      void save(nextOf(note, { gone: true, words: '' })).catch(() => {})
      void keep(note.words, { typed, as })
    }
  return (
    <Reply
      small={note.words}
      done={done}
      more={
        <>
          <p className="fine">I kept your words.</p>
          {FAULTS[why].again && (
            <div className="gap">
              <button type="button" className="dark white" onClick={again}>
                Try again
              </button>
            </div>
          )}
        </>
      }
    >
      <Own>{FAULTS[why].says}</Own>
    </Reply>
  )
}

/* ---------- they told Kakite something about themselves ---------- */

const InQuotes = ({ children }: { children: ReactNode }) => <b className="named">“{children}”</b>

/** It was about something else, so it isn't a note. Now it is after all. */
function useKeepSigned({ gone }: Made, note: Change, done: () => void) {
  const save = useSave(),
    tell = useNote()
  return () => {
    if (gone)
      void save(bringBack(gone, note.words)).then(
        () => tell({ words: 'Kept' }),
        (error) => tell({ words: asFault(error).says }),
      )
    done()
  }
}

/** "Shorter", with a card in front of them. That can go back too. */
function OfCard({ made, note, changeCard, done }: Pick<ResultProps, 'note' | 'changeCard' | 'done'> & { made: Made }) {
  const { says, was } = made.ofCard!,
    keepSigned = useKeepSigned(made, note, done)
  return (
    <Reply
      done={done}
      more={
        <div className="gap">
          {was !== undefined && changeCard && (
            <button type="button" className="dark" onClick={() => void changeCard(was)}>
              The one before
            </button>
          )}
          <button type="button" className="dark" onClick={keepSigned}>
            Keep “{shortly(note.words)}”
          </button>
        </div>
      }
    >
      {says}
    </Reply>
  )
}

function Saved({ made, note, done }: { made: Made; note: Change; done: () => void }) {
  const { written, gone } = made,
    [picked, setPicked] = useState<{ name: string; words: string }>(),
    keepSigned = useKeepSigned(made, note, done)
  const { words, which, name = '' } = written!,
    text = which ? picked : { name, words }
  // Signing only its name can't have meant anything else.
  const keep = gone && bareName(name) !== bareName(note.words) && (
    <button type="button" className="dark" onClick={keepSigned}>
      Keep “{shortly(note.words)}”
    </button>
  )
  if (!text)
    return (
      <Reply
        done={done}
        more={
          <div className="gap">
            {which?.map((one, i) => (
              <button key={i} type="button" className="dark" onClick={() => setPicked(one)}>
                {nameOf(one, which)}
              </button>
            ))}
            {keep}
          </div>
        }
      >
        <Own>Which one?</Own>
      </Reply>
    )
  return (
    <Reply
      small={text.name}
      done={done}
      more={
        <div className="gap">
          <Copy className="dark white" words={text.words} />
          {keep}
        </div>
      }
    >
      <span className="fixes">{text.words}</span>
    </Reply>
  )
}

function Learned({
  made: { note, was, written, gone },
  signed,
  done,
}: {
  made: Made
  signed: string
  done: () => void
}) {
  const save = useSave(),
    tell = useNote(),
    isText = note.kind === 'text',
    { name } = note.body as Body<'text' | 'voice'>
  /** Perhaps it was never meant to be saved. So what they signed is a note again. */
  const undo = () => {
    const back = [
      was ? nextOf(note, { words: was.words }) : nextOf(note, { gone: true }),
      ...(gone ? [bringBack(gone, signed)] : []),
    ]
    void Promise.all(back.map((change) => save(change))).catch((error) => tell({ words: asFault(error).says }))
    done()
  }
  if (written?.is === 'save' && note.kind === 'note')
    return (
      <Reply small={note.words} done={done}>
        What should I save? Sign it, and then “save that as {name}”.
      </Reply>
    )
  return (
    <Reply
      small={
        <>
          {was ? 'Changed.' : 'Saved.'} Sign <InQuotes>{name}</InQuotes>{' '}
          {isText ? 'to use it.' : 'and I write like this.'}
        </>
      }
      done={done}
      more={
        <div className="gap">
          <button type="button" className="dark white" onClick={done}>
            Good
          </button>
          <Go className="dark" to={['you', isText ? 'texts' : 'writing']} onClick={done}>
            Change it
          </Go>
          <button type="button" className="dark" onClick={undo}>
            Undo
          </button>
        </div>
      }
    >
      <span className="fixes">{note.words}</span>
    </Reply>
  )
}

/** Two turns with the left hand, and they never said so. It's asked once on each device: a phone may only be in the way of the other one. */
function WhichHand({ done }: { done: () => void }) {
  const engine = useEngine()
  useEffect(() => engine.camera.change({ asked: true }), [engine])
  return (
    <div className="reply after">
      <p className="fine">Do you sign with your left hand?</p>
      <div className="gap">
        <button
          type="button"
          className="dark white"
          onClick={() => {
            engine.camera.change({ hand: 'left' })
            done()
          }}
        >
          Yes
        </button>
        <button
          type="button"
          className="dark"
          onClick={() => {
            engine.camera.change({ hand: 'right' })
            done()
          }}
        >
          No
        </button>
      </div>
    </div>
  )
}
