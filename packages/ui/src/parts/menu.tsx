// A list of things to do, at the button you pressed. Everything in it says in words what it does.
import { Menu as Base } from '@base-ui/react/menu'
import { useState, type ReactElement, type ReactNode } from 'react'
import { useOpensIn } from './which-window.tsx'

export type Does = { says: string; picture?: ReactNode; does: () => void }
/** One you type yourself, at the end of what's offered. */
type Types = { says: string; got: (words: string) => void }
export function Menu({
  button,
  items,
  types,
  more = [],
  side = 'bottom',
  align = 'start',
  opens,
}: {
  /** What you press, as it looks when it's closed. */ button: ReactElement<Record<string, unknown>>
  items: readonly (Does | undefined)[]
  types?: Types
  /** Under a thin line: something else than what's above. */ more?: readonly (Does | undefined)[]
  side?: 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
  /** May it open now? A press that ended a push opens nothing. */ opens?: () => boolean
}) {
  const [isOpen, setIsOpen] = useState(false),
    under = more.filter((one) => one !== undefined)
  return (
    <Base.Root modal={false} open={isOpen} onOpenChange={(open) => setIsOpen(open && (opens?.() ?? true))}>
      <Base.Trigger render={button} />
      <Base.Portal container={useOpensIn()}>
        <Base.Positioner className="floats" side={side} align={align} sideOffset={8} collisionPadding={12}>
          <Base.Popup className="pop">
            {items.map((one) => one && <Item key={one.says} {...one} />)}
            {types && <TypedOne {...types} done={() => setIsOpen(false)} />}
            {under.length > 0 && <Base.Separator className="pop-line" />}
            {under.map((one) => (
              <Item key={one.says} {...one} />
            ))}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}

const Item = ({ says, picture, does }: Does) => (
  <Base.Item className="pop-row" onClick={does}>
    {picture}
    {says}
  </Base.Item>
)

function TypedOne({ says, got, done }: Types & { done: () => void }) {
  const [words, setWords] = useState('')
  return (
    <form
      onSubmit={(sent) => {
        sent.preventDefault()
        if (words.trim()) got(words.trim())
        setWords('')
        done()
      }}
    >
      <input
        aria-label={says}
        placeholder={says}
        autoComplete="off"
        autoCapitalize="words"
        value={words}
        // The menu looks for an item with that letter otherwise.
        onKeyDown={(press) => press.key !== 'Escape' && press.stopPropagation()}
        onChange={(typed) => setWords(typed.target.value)}
      />
    </form>
  )
}
