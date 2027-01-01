// What the line to sign on says for as long as something is open. Two can be open at once, like whoever is in front and a letter that's still leaving, so each takes only its own away again.
import { useCallback, useState } from 'react'

export type Hint = {
  says: string
  /** Also when there's a picture, because it's what they're asked right now. */ isFirst: boolean
}

export function useHints() {
  const [all, setAll] = useState<readonly Hint[]>([]),
    put = useCallback(
      (says: string, isFirst = false) => {
        const one = { says, isFirst }
        setAll((was) => [...was, one])
        return () => setAll((was) => was.filter((its) => its !== one))
      },
      [setAll],
    )
  return [all.at(-1), put] as const
}
