// It opens where it lies. In a list, one closes when the next one opens.
import { Accordion } from '@base-ui/react/accordion'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

type Row = { id: string; says: ReactNode; small?: ReactNode; inside: ReactNode }
export const Opens = ({ rows, open }: { rows: readonly Row[]; /** Lies open from the start. */ open?: string }) => (
  <Accordion.Root className="opens-list" {...(open && { defaultValue: [open] })}>
    {rows.map(({ id, says, small, inside }) => (
      <Accordion.Item key={id} value={id}>
        <Accordion.Header render={<div />}>
          <Accordion.Trigger className="opens-row">
            <span>
              {says}
              {small && <small>{small}</small>}
            </span>
            <ChevronDown size={17} aria-hidden />
          </Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel className="opens-in">
          <div>{inside}</div>
        </Accordion.Panel>
      </Accordion.Item>
    ))}
  </Accordion.Root>
)
