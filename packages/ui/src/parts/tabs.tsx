// Two to five sides of the same thing. Words, and a line under the one you're on.
import { Tabs as Base } from '@base-ui/react/tabs'
import type { ReactNode } from 'react'

type Tab = { id: string; says: ReactNode; /** Left out when the page draws it itself, below. */ shows?: ReactNode }
export const Tabs = ({
  name,
  tabs,
  on,
  go,
}: {
  /** What all of them are about, for a screen reader. */ name: string
  tabs: readonly Tab[]
  on: string
  go: (id: string) => void
}) => (
  <Base.Root className="tabs-all" value={on} onValueChange={(id) => go(String(id))}>
    {/* An arrow goes to the next one and shows it. */}
    <Base.List className="tabs" aria-label={name} activateOnFocus>
      {tabs.map(({ id, says }) => (
        <Base.Tab key={id} value={id} className="tab">
          {says}
        </Base.Tab>
      ))}
      <Base.Indicator className="tab-line" />
    </Base.List>
    {tabs.map(
      ({ id, shows }) =>
        shows !== undefined && (
          <Base.Panel key={id} value={id} className="tab-shows">
            {shows}
          </Base.Panel>
        ),
    )}
  </Base.Root>
)
