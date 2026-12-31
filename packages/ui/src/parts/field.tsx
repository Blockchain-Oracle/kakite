// A box to type in, with what it's for over it and what's wrong with it under it.
import { Field as Base } from '@base-ui/react/field'
import type { ComponentProps, ReactNode } from 'react'

type Box = Omit<ComponentProps<'input'>, 'className' | 'value' | 'onChange'> & Pick<ComponentProps<'textarea'>, 'rows'>
export const Field = ({
  name,
  isNameShown = true,
  hint,
  wrong,
  value,
  change,
  isLong = false,
  rows,
  ...box
}: Omit<Box, 'name'> & {
  /** What goes in it. */ name: ReactNode
  /** Something right over it says it already, so it's only for a screen reader. */ isNameShown?: boolean
  hint?: ReactNode
  wrong?: string | undefined
  value: string
  change: (to: string) => void
  /** Several lines. It grows with what's in it. */ isLong?: boolean
}) => (
  <Base.Root className="field" invalid={Boolean(wrong)}>
    <Base.Label className={isNameShown ? undefined : 'sr'}>{name}</Base.Label>
    <Base.Control {...box} value={value} onValueChange={change} {...(isLong && { render: <textarea rows={rows} /> })} />
    {hint && !wrong && <Base.Description render={<small />}>{hint}</Base.Description>}
    {wrong && (
      <Base.Error match render={<small />} role="alert">
        {wrong}
      </Base.Error>
    )}
  </Base.Root>
)
