// A link they gave out to something signed: what's in it, the link itself, and taking it back.
import { asFault } from '@kakite/core/faults'
import type { Shared } from '@kakite/core/kept/shared'
import { Link2 } from 'lucide-react'
import { useState } from 'react'
import { useTakeBack } from '../use/links.ts'
import { useNote } from '../use/note.ts'
import { Go, useWhere } from '../parts/which-window.tsx'
import { Button } from '../parts/button.tsx'
import { LinkSheet } from '../frame/link-sheet.tsx'
import { inOneLine } from './library/line.tsx'
import { dayOf, timeOf } from '@kakite/core/when'
import { useEngine } from '../use/provider.tsx'

export const SharedLine = ({ shared: { id, words, madeAt } }: { shared: Shared }) => (
  <Go className="item" to={['library', id]}>
    <span className="mark">
      <Link2 size={21} aria-hidden />
    </span>
    <span>
      <b>{inOneLine(words)}</b>
      <small>Signed, for anybody with the link</small>
    </span>
    <time dateTime={madeAt}>{timeOf(madeAt)}</time>
  </Go>
)

export function SharedOpen({ shared: { id, address, words, hasOf, madeAt } }: { shared: Shared }) {
  const engine = useEngine(),
    [sharing, show] = useState(false)
  const take = useTakeBack(),
    note = useNote(),
    { go } = useWhere(),
    [isTaking, setIsTaking] = useState(false)
  const back = async (button: HTMLButtonElement) => {
    const here = engine.me.whileHere(),
      reader = button.closest('.library-aside')
    setIsTaking(true)
    try {
      await take(id)
      if (!here()) return
      if (reader?.isConnected) go('/library', true)
      note({ words: 'Taken back. The link opens nothing now.' })
    } catch (error) {
      if (!here()) return
      setIsTaking(false)
      note({ words: asFault(error).says })
    }
  }
  return (
    <article className="reading-paper saved-message">
      <header className="reading-title">
        <span className="mark">
          <Link2 size={21} aria-hidden />
        </span>
        <div>
          <b>Signed, for anybody with the link</b>
          <time dateTime={madeAt}>
            {dayOf(madeAt)} at {timeOf(madeAt)}
          </time>
        </div>
        <Go to={['library']} replace className="reading-close">
          Close
        </Go>
      </header>
      <div className="reading-body">
        <h3>What they can read</h3>
        <p className="letter-text" dir="auto">
          {words}
        </p>
        {hasOf && <p className="delivery">They can open the whole text too.</p>}
        <p className="delivery">
          Taking it back closes the link for everyone. The message stays in the chat. You can’t undo this.
        </p>
      </div>
      <footer className="reading-actions">
        <Button disabled={isTaking} onClick={() => show(true)}>
          Share
        </Button>
        <a className="btn plain" href={address} target="_blank" rel="noreferrer">
          See it
        </a>
        <Button look="plain" busy={isTaking} onClick={(event) => void back(event.currentTarget)}>
          Take it back
        </Button>
      </footer>
      {sharing && <LinkSheet kind="letter" address={address} close={() => show(false)} />}
    </article>
  )
}
