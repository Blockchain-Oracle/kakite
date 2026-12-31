import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Switch } from '@base-ui/react/switch'
import type { ReactNode } from 'react'

/** One line in the settings: what it is, why, and what you press. */
export const Setting = ({ name, why, children }: { name: string; why?: string; children?: ReactNode }) => (
  <div className="set">
    <span>
      <b>{name}</b>
      {why && <small>{why}</small>}
    </span>
    {children}
  </div>
)

export const SwitchSetting = ({
  name,
  why,
  on,
  change,
}: {
  name: string
  why?: string
  on: boolean
  change: (on: boolean) => void
}) => (
  <Setting name={name} {...(why && { why })}>
    <Switch.Root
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
      <Switch.Thumb />
    </Switch.Root>
  </Setting>
)

/** One of a few, all of them in sight. */
export const Choice = <T extends string>({
  name,
  of,
  now,
  change,
  className = 'choice',
  item,
}: {
  name: string
  of: readonly (readonly [T, ReactNode])[]
  /** Something else, like "some", and none of them is on. */ now: string
  change: (to: T) => void
  className?: string
  item?: string
}) => (
  <RadioGroup className={className} aria-label={name} value={now} onValueChange={(to) => change(to as T)}>
    {of.map(([value, says]) => (
      <Radio.Root
        key={value}
        value={value}
        nativeButton
        render={(props) => (
          <button {...props} type="button">
            {props.children}
          </button>
        )}
        className={item}
      >
        {says}
      </Radio.Root>
    ))}
  </RadioGroup>
)
