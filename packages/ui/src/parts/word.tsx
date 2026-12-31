// The word you can press, with a list under it: one out of a few. `Word` when you see all of them, `SearchedWord` when you'd have to look for it.
import { Combobox } from '@base-ui/react/combobox'
import { Select } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { useOpensIn } from './which-window.tsx'

export type OneOf<Id extends string = string> = { id: Id; says: string; small?: string }
type Its<Id extends string> = {
  /** What it's about, for a screen reader: "Send or share". */ name: string
  of: readonly OneOf<Id>[]
  is: Id
  pick: (id: Id) => void
}

const Row = ({ says, small }: OneOf) => (
  <span>
    {says}
    {small && <small>{small}</small>}
  </span>
)

export const Word = <Id extends string>({ name, of, is, pick, off = false }: Its<Id> & { off?: boolean }) => (
  <Select.Root value={is} onValueChange={(id) => id !== null && pick(id as Id)} modal={false} disabled={off}>
    <Select.Trigger className="pick-word" aria-label={name}>
      <Select.Value>{(id: string) => of.find((one) => one.id === id)?.says ?? id}</Select.Value>
      <ChevronDown strokeWidth={3} aria-hidden />
    </Select.Trigger>
    <Select.Portal container={useOpensIn()}>
      <Select.Positioner className="floats" sideOffset={8} collisionPadding={12} alignItemWithTrigger={false}>
        <Select.Popup className="pop">
          {of.map((one) => (
            <Select.Item key={one.id} value={one.id} label={one.says} className="pop-row">
              <Select.ItemText render={<div />}>
                <Row {...one} />
              </Select.ItemText>
              <Select.ItemIndicator className="tick">
                <Check size={19} strokeWidth={2.6} aria-hidden />
              </Select.ItemIndicator>
            </Select.Item>
          ))}
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
)

export const SearchedWord = <Id extends string>({
  name,
  of,
  is,
  pick,
  look,
}: Its<Id> & { /** What stands in the empty box: "Find a flight". */ look: string }) => (
  <Combobox.Root
    items={of}
    value={of.find(({ id }) => id === is) ?? null}
    onValueChange={(one) => one && pick(one.id)}
    itemToStringLabel={(one: OneOf<Id>) => one.says}
    isItemEqualToValue={(a: OneOf<Id>, b: OneOf<Id>) => a.id === b.id}
  >
    <Combobox.Trigger className="pick-word" aria-label={name}>
      <Combobox.Value>{(one: OneOf<Id> | null) => one?.says}</Combobox.Value>
      <ChevronDown strokeWidth={3} aria-hidden />
    </Combobox.Trigger>
    <Combobox.Portal container={useOpensIn()}>
      <Combobox.Positioner className="floats" sideOffset={8} collisionPadding={12}>
        <Combobox.Popup className="pop" aria-label={name}>
          <Combobox.Input placeholder={look} aria-label={look} />
          <Combobox.Empty>Nothing with that name</Combobox.Empty>
          <Combobox.List>
            {(one: OneOf<Id>) => (
              <Combobox.Item key={one.id} value={one} className="pop-row">
                <Row {...one} />
                <Combobox.ItemIndicator className="tick">
                  <Check size={19} strokeWidth={2.6} aria-hidden />
                </Combobox.ItemIndicator>
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
)
