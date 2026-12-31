// Which one? The same tiles wherever you pick: a person, an app, a letter, a call. And a few words beside each other, where all of them fit on one line.
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import type { ReactNode } from 'react'

/** The likeliest comes first and is a little lighter. No date, then there's no small line. */
export type Tile = { id: string; picture: ReactNode; name: string; when?: string; isLikely?: boolean }
/** A tile does it at once, so it's a button and not a choice that waits for a second press. */
export const Tiles = ({ of, pick }: { of: readonly Tile[]; pick: (id: string) => void }) => (
  <div className="tiles">
    {of.map(({ id, picture, name, when, isLikely }) => (
      <button key={id} type="button" data-likely={isLikely ? '' : undefined} onClick={() => pick(id)}>
        <span className="tile-shows" aria-hidden>
          {picture}
        </span>
        <b dir="auto">{name}</b>
        {when && <small>{when}</small>}
      </button>
    ))}
  </div>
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
