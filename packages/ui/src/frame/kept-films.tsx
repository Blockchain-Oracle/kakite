// What you signed and couldn't be read yet, what came back while you were somewhere else, and what you asked for without internet.
import { FAULTS, type FaultCode } from '@kakite/core/faults'
import { asChange, type Of } from '@kakite/core/kept/kept'
import { KEPT_SAYS } from '@kakite/core/signing/own'
import { newNote } from '@kakite/core/kept/thing'
import { Hand } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { asDeleted } from '../data/making.ts'
import type { KeptFilm } from '../engine/kept/films.ts'
import type { Wish } from '../engine/kept/wishes.ts'
import { Own, OwnSays } from '../moments/sign-it.tsx'
import { Button } from '../parts/button.tsx'
import { Reply } from '../parts/reply.tsx'
import { timeOf } from '@kakite/core/when'
import { notYet, useNote } from '../use/note.ts'
import { useEngine } from '../use/provider.tsx'
import { useSave } from '../use/things.ts'
import type { Keep } from './shape-context.ts'

const NO_HOURS: FaultCode[] = ['your-day-used', 'hours-used', 'stopped']

/** In the shape, right after signing: why it can't be read now. It's safe, and it's read by itself as soon as it can be. */
export function KeptUnread({ film, signAgain, type }: { film: KeptFilm; signAgain: () => void; type: () => void }) {
  const engine = useEngine()
  const { why = 'broke', stuck } = film
  const typing = (
    <button type="button" className="dark" onClick={type}>
      Type
    </button>
  )
  if (stuck) {
    const drop = (next: () => void) => () => {
      void engine.films.drop(film.id)
      next()
    }
    return (
      <Reply
        more={
          <div className="gap">
            <button type="button" className="dark white" onClick={drop(signAgain)}>
              Sign it again
            </button>
            <button type="button" className="dark" onClick={drop(type)}>
              Type it
            </button>
          </div>
        }
      >
        <Own>{FAULTS[why].says}</Own>
      </Reply>
    )
  }
  if (why === 'no-internet')
    return (
      <Reply more={<div className="gap">{typing}</div>}>
        <Own>No internet. I’ll read it when it’s back.</Own>
      </Reply>
    )
  if (NO_HOURS.includes(why))
    return (
      <Reply
        more={
          <>
            <p className="fine">I kept it, and I’ll read it when there’s time again.</p>
            <div className="gap">{typing}</div>
          </>
        }
      >
        <OwnSays words={KEPT_SAYS} />
        That’s all the signing for now.
      </Reply>
    )
  return (
    <Reply
      more={
        <>
          <p className="fine">I kept what you signed.</p>
          <div className="gap">
            <button
              type="button"
              className="dark white"
              onClick={() => void engine.films.read(film.id).catch(() => {})}
            >
              Try again
            </button>
            {typing}
          </div>
        </>
      }
    >
      <Own>{FAULTS[why].says}</Own>
    </Reply>
  )
}

const sayWhy = ({ why, stuck }: KeptFilm) => {
  if (!why) return 'I’m reading it.'
  if (stuck) return FAULTS[why].says
  if (why === 'no-internet') return 'No internet. I’ll read it when it’s back.'
  if (NO_HOURS.includes(why)) return 'No signing time left. I’ll read it when there is.'
  return FAULTS[why].says
}

/** On Home, for as long as it waits for you. Nothing is done with the words until you say so. */
export function WaitingFilm({ film }: { film: KeptFilm }) {
  const engine = useEngine(),
    save = useSave(),
    tell = useNote()
  const [busy, setBusy] = useState(false)
  const at = `Signed at ${timeOf(film.at)}.`
  const drop = () => engine.films.drop(film.id)
  // A recovered sentence has lost its destination. “Keep it” is consent
  // to save the text, never to run it against what happens to be open now.
  const take = async (words: string) => {
    const here = engine.me.whileHere()
    setBusy(true)
    try {
      const saved = await engine.things.now()
      if (!here()) return
      // The same note may already be queued after a failed network write.
      if (!saved.some((one) => one.id === film.id)) {
        await save({ ...newNote(words), id: film.id, madeAt: film.at })
      }
      await drop()
      if (here()) tell({ words: 'Kept in Library.' })
    } catch (error) {
      if (here()) tell(notYet(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card
      title={film.words ?? (film.words === '' ? 'I didn’t see any signing' : 'Something you signed')}
      small={film.words ? at : `${at} ${film.words === undefined ? sayWhy(film) : ''}`}
    >
      {film.words && (
        <Button busy={busy} onClick={() => void take(film.words!)}>
          Keep it
        </Button>
      )}
      {film.why && !film.stuck && (
        <Button onClick={() => void engine.films.read(film.id).catch(() => {})}>Try now</Button>
      )}
      <Button look="plain" disabled={busy} onClick={() => void drop()}>
        Throw it away
      </Button>
    </Card>
  )
}

/** Asked for without internet, and the page was closed before it was back. Their words are kept, and nothing has been done with them. */
export function WaitingWish({ id, as, words, at, typed, note, keep }: Wish & { note: Of<'note'>; keep: Keep }) {
  const engine = useEngine(),
    save = useSave(),
    [busy, setBusy] = useState(false)
  const goOn = async () => {
    const here = engine.me.whileHere()
    setBusy(true)
    try {
      await engine.wishes.over(id)
      if (!here()) return
      await keep(words, { typed: Boolean(typed), as })
      if (here()) await save(asDeleted(asChange(note))).catch(() => {})
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card title={words} small={`You asked at ${timeOf(at)}, without internet. Your words are kept.`}>
      <Button busy={busy} onClick={() => void goOn()}>
        Go on
      </Button>
      <Button look="plain" onClick={() => void engine.wishes.over(id)}>
        Leave it
      </Button>
    </Card>
  )
}

const Card = ({ title, small, children }: { title: string; small: string; children: ReactNode }) => (
  <article className="waits">
    <span className="mark">
      <Hand size={21} aria-hidden />
    </span>
    <div>
      <h3>{title}</h3>
      <p className="soft">{small}</p>
      <div className="gap">{children}</div>
    </div>
  </article>
)
