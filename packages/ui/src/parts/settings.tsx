import { Switch as Radix, ToggleGroup } from 'radix-ui'
import { useId, type ReactNode } from 'react'

/** One line in the settings: what it is, why, and what you press. */
export const Setting = ({ name, why, children, first = false }: { name: string; why?: string; children: ReactNode; first?: boolean }) => (
  <div className={first ? 'set first' : 'set'}>
    <span><b>{name}</b>{why && <small>{why}</small>}</span>
    {children}
  </div>
)

export function SwitchSetting({ name, why, on, change, first }: { name: string; why?: string; on: boolean; change: (on: boolean) => void; first?: boolean }) {
  const id = useId()
  return (
    <Setting name={name} {...(why && { why })} {...(first && { first })}>
      <Radix.Root id={id} className="switch" aria-label={name} checked={on} onCheckedChange={change}><Radix.Thumb /></Radix.Root>
    </Setting>
  )
}

export const Choice = <T extends string>({ name, of, now, change }: { name: string; of: readonly (readonly [T, string])[]; now: T; change: (to: T) => void }) => (
  <ToggleGroup.Root type="single" className="choice" aria-label={name} value={now} onValueChange={(to) => { if (to) change(to as T) }}>
    {of.map(([value, says]) => <ToggleGroup.Item key={value} value={value}>{says}</ToggleGroup.Item>)}
  </ToggleGroup.Root>
)
