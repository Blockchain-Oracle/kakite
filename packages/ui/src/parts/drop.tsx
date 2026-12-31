// A short list that opens at what you pressed. Everything in it says in words what it does.
import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

export type DropItem = { says: string; does: () => void }
export const Drop = ({
  trigger,
  items,
  side = 'top',
  align = 'end',
}: {
  /** The button it belongs to, as it looks when it's closed. */ trigger: ReactElement<Record<string, unknown>>
  items: readonly (DropItem | undefined)[]
  side?: 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
}) => (
  <Menu.Root modal={false}>
    <Menu.Trigger render={trigger} />
    <Menu.Portal>
      <Menu.Positioner className="drop-floats" side={side} align={align} sideOffset={8} collisionPadding={12}>
        <Menu.Popup className="drop">
          {items.map(
            (one) =>
              one && (
                <Menu.Item key={one.says} className="drop-item" onClick={one.does}>
                  {one.says}
                </Menu.Item>
              ),
          )}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
)
