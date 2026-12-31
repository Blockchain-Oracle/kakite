// On and off. The words beside it say what, and they can be pressed too.
import { Switch as Base } from '@base-ui/react/switch'
import type { ReactNode } from 'react'

type Its = { name: string; on: boolean; change: (on: boolean) => void }
export const Switch = ({ name, on, change }: Its) => (
  <Base.Root
    nativeButton
    render={(props) => (
      <button {...props} type="button">
        {props.children}
      </button>
    )}
    className="switch"
    aria-label={name}
    checked={on}
    onCheckedChange={(to) => change(to)}
  >
    <Base.Thumb />
  </Base.Root>
)

/** One line of a list: what it is, why, and what you press. */
export const Setting = ({ name, why, children }: { name: string; why?: string; children?: ReactNode }) => (
  <div className="set">
    <span>
      <b>{name}</b>
      {why && <small>{why}</small>}
    </span>
    {children}
  </div>
)

export const SwitchSetting = ({ why, ...its }: Its & { why?: string }) => (
  <Setting name={its.name} {...(why && { why })}>
    <Switch {...its} />
  </Setting>
)
