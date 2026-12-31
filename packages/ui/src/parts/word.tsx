// One of a few, in the shape of a word you press. The list is the system's own, so it works everywhere.
import { ChevronDown } from 'lucide-react'

export type OneOf = readonly [value: string, says: string]
export const PickOne = ({
  label,
  value,
  of,
  pick,
}: {
  label: string
  value: string
  of: readonly OneOf[]
  pick: (value: string) => void
}) => (
  <label className="pick-one">
    {label}
    <span>
      {of.find(([one]) => one === value)?.[1] ?? value}
      <ChevronDown size={16} aria-hidden />
      <select value={value} onChange={(picked) => pick(picked.target.value)}>
        {of.map(([one, says]) => (
          <option key={one} value={one}>
            {says}
          </option>
        ))}
      </select>
    </span>
  </label>
)
