import { type CSSProperties, useId } from 'react'

type PickOneProps<Id extends string> = {
  label: string
  options: readonly { id: Id; name: string }[]
  value: Id
  onPick: (id: Id) => void
}

/** Two to five views of the same thing. The thumb slides to the word you press; the arrow keys move it too. */
export function PickOne<Id extends string>({ label, options, value, onPick }: PickOneProps<Id>) {
  const group = useId()
  const at = options.findIndex(({ id }) => id === value)
  return (
    <fieldset
      style={{ '--at': at, '--of': options.length } as CSSProperties}
      className="relative isolate grid w-fit max-w-full auto-cols-fr grid-flow-col rounded-full bg-blush p-1 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
    >
      <legend className="sr-only">{label}</legend>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 -z-10 w-[calc((100%-0.5rem)/var(--of))] translate-x-[calc(100%*var(--at))] rounded-full bg-white shadow-[0_1px_2px_#1b131c1f,0_0_0_1px_#1b131c0f] transition-[translate] duration-[250ms] ease-settle motion-reduce:transition-none"
      />
      {options.map(({ id, name }) => (
        <label
          key={id}
          className="grid min-h-11 cursor-pointer place-items-center rounded-full px-4 text-body font-medium whitespace-nowrap text-ink-quiet transition-colors duration-touch hover:text-ink has-checked:text-ink max-sm:px-3 max-[22.5rem]:px-1.5 max-[22.5rem]:text-small"
        >
          <input type="radio" name={group} value={id} checked={id === value} onChange={() => onPick(id)} className="sr-only" />
          {name}
        </label>
      ))}
    </fieldset>
  )
}
