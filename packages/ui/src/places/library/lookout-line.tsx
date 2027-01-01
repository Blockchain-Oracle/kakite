// Somebody they want to hear from: "Your landlord. I’ll tell you when they write." Once they have, the letter opens from here.
import { asChange, type Mine } from '@kakite/core/kept/kept'
import { lookoutOf, saysNoMore } from '@kakite/core/kept/lookout'
import { nextOf } from '@kakite/core/kept/thing'
import { shortWhen } from '@kakite/core/when'
import { Eye, X } from 'lucide-react'
import { useShape } from '../../frame/shape-context.ts'
import { TheyWrote } from '../../moments/somebody-wrote.tsx'
import { useKeepsDue } from '../../use/due.ts'
import { useNote } from '../../use/note.ts'

export function LookoutLine({ one }: { one: Mine }) {
  const keep = useKeepsDue(),
    tell = useNote(),
    { say } = useShape(),
    { came, every } = lookoutOf(one),
    { words: name } = one
  const drops = () => {
    keep(nextOf(asChange(one), { gone: true }))
    tell({ words: saysNoMore(name), undo: () => keep({ ...asChange(one), madeAt: new Date().toISOString() }) })
  }
  return (
    <li>
      <Eye size={21} aria-hidden />
      <span>
        <b dir="auto">{name}</b>
        <small>
          {came
            ? `They wrote${every ? ' last' : ''}: ${shortWhen(came.when)}`
            : `I’ll tell you ${every ? 'every time' : 'when'} they write.`}
        </small>
      </span>
      {came && (
        <button
          type="button"
          className="btn plain"
          onClick={() => say(<TheyWrote isOpen one={one} came={came} close={() => say(null)} />)}
        >
          Open
        </button>
      )}
      <button type="button" className="btn plain round" aria-label={`Stop “${name}”`} onClick={drops}>
        <X size={20} aria-hidden />
      </button>
    </li>
  )
}
