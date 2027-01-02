// Where whoever signs stands on a page of ours, and where what can be pressed beside them goes. A paper that lies there has room for both: on its upper edge, and in its last row. Without one they stand on the page's lower edge, and the rest is in the black shape.
import { createContext, use, useState } from 'react'

type Sets = (node: HTMLElement | null) => (() => void) | undefined
/** The last one that came has it, and when it goes, the one before it has it again. */
function useLast() {
  const [all, set] = useState<readonly HTMLElement[]>([]),
    [sets] = useState((): Sets => (node) => {
      if (!node) return undefined
      set((now) => [...now, node])
      return () => set((now) => now.filter((one) => one !== node))
    })
  return { last: all.at(-1), sets }
}
export function useSignerPlaces() {
  const stage = useLast(),
    acts = useLast()
  return { stage: stage.last, acts: acts.last, sets: { stage: stage.sets, acts: acts.sets } }
}
const nowhere: Sets = () => undefined
/** For a paper: `<div ref={useSignerRoom().stage} className="signer-stage" />`. */
export const SignerPlacesContext = createContext({ stage: nowhere, acts: nowhere })
export const useSignerRoom = () => use(SignerPlacesContext)
