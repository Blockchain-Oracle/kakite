// What you signed and couldn't be read yet, and what came back while you were somewhere else.
import { FAULTS, type FaultCode } from '@kakite/core/faults'
import { useQueryClient } from '@tanstack/react-query'
import { Hand } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { dropFilm, readKept, type KeptFilm } from '../data/films.ts'
import { Button } from '../parts/button.tsx'
import { Reply } from '../parts/reply.tsx'
import { timeOf } from '../parts/when.ts'

const NO_HOURS: FaultCode[] = ['your-day-used', 'hours-used', 'stopped']

/** In the shape, right after signing: why it can't be read now. It's safe, and it's read by itself as soon as it can be. */
export function KeptUnread({ film, signAgain, type }: { film: KeptFilm; signAgain: () => void; type: () => void }) {
  const client = useQueryClient()
  const { why = 'broke', stuck } = film
  const typing = <button type="button" className="dark" onClick={type}>Type</button>
  if (stuck) {
    const drop = (next: () => void) => () => { void dropFilm(client, film.id); next() }
    return <Reply more={<div className="gap"><button type="button" className="dark white" onClick={drop(signAgain)}>Sign it again</button><button type="button" className="dark" onClick={drop(type)}>Type it</button></div>}>{FAULTS[why].says}</Reply>
  }
  if (why === 'no-internet') return <Reply more={<><p className="fine">I’ll read it as soon as it’s back.</p><div className="gap">{typing}</div></>}>No internet. I’ve kept it.</Reply>
  if (NO_HOURS.includes(why)) return <Reply more={<><p className="fine">I’ve kept what you signed, and I’ll read it when there’s time again. Typing still does everything.</p><div className="gap">{typing}</div></>}>That’s all the signing for now.</Reply>
  return <Reply more={<><p className="fine">I’ve kept what you signed.</p><div className="gap"><button type="button" className="dark white" onClick={() => void readKept(client, film.id).catch(() => {})}>Try again</button>{typing}</div></>}>{FAULTS[why].says}</Reply>
}

const sayWhy = ({ why, stuck }: KeptFilm) => {
  if (!why) return 'I’m reading it now. It takes about half a minute.'
  if (stuck) return FAULTS[why].says
  if (why === 'no-internet') return 'No internet. I’ll read it when it’s back.'
  if (NO_HOURS.includes(why)) return 'There’s no signing time left right now. I’ll read it when there is.'
  return `${FAULTS[why].says} I’ll try again by myself.`
}

/** On Home, for as long as it waits for you. Nothing is done with the words until you say so. */
export function WaitingFilm({ film, keep }: { film: KeptFilm; keep: (words: string) => Promise<unknown> }) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const at = `You signed this at ${timeOf(film.at)}.`
  const drop = () => dropFilm(client, film.id)
  const take = async (words: string) => { setBusy(true); await keep(words); await drop() }
  return (
    <Card title={film.words ?? (film.words === '' ? 'I didn’t see any signing' : 'Something you signed')} small={film.words ? at : `${at} ${film.words === undefined ? sayWhy(film) : ''}`}>
      {film.words && <Button busy={busy} onClick={() => void take(film.words!)}>Keep it</Button>}
      {film.why && !film.stuck && <Button onClick={() => void readKept(client, film.id).catch(() => {})}>Try now</Button>}
      <Button look="plain" onClick={() => void drop()}>Throw it away</Button>
    </Card>
  )
}

const Card = ({ title, small, children }: { title: string; small: string; children: ReactNode }) => (
  <article className="waits">
    <span className="mark"><Hand size={21} aria-hidden /></span>
    <div><h3>{title}</h3><p className="soft">{small}</p><div className="gap">{children}</div></div>
  </article>
)
