import type { ForgetReceipt } from '@kakite/core/cards/card'
import type { Of } from '@kakite/core/kept/kept'
import { changeOf, type News } from '@kakite/core/kept/thing'
import { Undo2 } from 'lucide-react'
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react'
import { ask } from '../../engine/ask.ts'
import { useMe } from '../../use/me.ts'
import { notYet, useNote } from '../../use/note.ts'
import { useEngine } from '../../use/provider.tsx'
import { useSave } from '../../use/things.ts'

type Pending = { label: string; apply: () => Promise<void> }
type Bin = {
  marked: Map<string, Pending>
  remove: (letter: ForgetReceipt | Of<'note'>, label: string) => void
  undo: (id: string) => void
}
const BinContext = createContext<Bin | null>(null)
export const useBin = () => use(BinContext)!

// A deletion belongs to this visit, across filters and reader changes.
// Nothing touches the record until they leave Library. Undo is local.
export function LibraryBin({ children }: { children: ReactNode }) {
  const engine = useEngine(),
    tell = useNote(),
    save = useSave()
  const owner = useMe().data?.person?.id
  const pending = useRef(new Map<string, Pending>())
  const [marked, show] = useState(new Map<string, Pending>())
  useEffect(() => {
    const entries = pending.current
    const leave = () => {
      const changes = [...entries.values()]
      entries.clear()
      for (const change of changes) void change.apply()
    }
    const restore = () => show(new Map(entries))
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', restore)
      leave()
    }
  }, [])

  const remove: Bin['remove'] = (letter, label) => {
    const here = engine.me.whileHere()
    const current = () => here() && engine.me.person()?.id === owner
    const apply = async () => {
      if ('kind' in letter) {
        if (!current()) return
        const { id, kind, saw, madeAt } = letter
        try {
          await save(changeOf({ id, kind, saw, madeAt, words: '', body: {}, gone: true }))
        } catch (error) {
          if (current()) tell(notYet(error))
        }
        return
      }
      if (!owner) return
      const { id, n, print } = letter
      try {
        const news = await ask<Pick<News, 'cards' | 'jobs'>>('/api/cards/forget', {
          method: 'POST',
          as: owner,
          body: { id, n, print },
          last: true,
        })
        if (current()) engine.things.putNews(owner, news)
      } catch (error) {
        if (!current()) return
        tell({ words: 'I couldn’t confirm the deletion. ' + notYet(error).words })
        void engine.things.lookAgain()
      }
    }
    pending.current.set(letter.id, { label, apply })
    show(new Map(pending.current))
  }
  const undo = (id: string) => {
    pending.current.delete(id)
    show(new Map(pending.current))
  }
  return <BinContext value={{ marked, remove, undo }}>{children}</BinContext>
}

export function LibraryRow({ id, children }: { id: string; children: ReactNode }) {
  const { marked, undo } = useBin()
  const removed = marked.get(id)
  if (!removed) return children
  return (
    <div className="deleted-letter">
      <span role="status">{removed.label} deleted</span>
      <button
        type="button"
        data-undo={id}
        aria-label={'Undo deletion of ' + removed.label}
        onClick={(event) => {
          const row = event.currentTarget.parentElement?.parentElement
          undo(id)
          requestAnimationFrame(() => row?.querySelector<HTMLElement>('.item')?.focus({ preventScroll: true }))
        }}
      >
        <Undo2 size={20} aria-hidden />
        Undo
      </button>
    </div>
  )
}
