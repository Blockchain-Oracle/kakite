import { useEffect, useState } from 'react'

const isText = (one: unknown) => one instanceof HTMLTextAreaElement || one instanceof HTMLInputElement

/** Something they typed is still in its box, in any place there is now or will be. Then a newer Kakite waits. */
export function useUnfinished() {
  const [is, setIs] = useState(false)
  useEffect(() => {
    const typed = new Set<HTMLInputElement | HTMLTextAreaElement>()
    // A box that's gone, or empty again, was finished one way or the other. A press does that, and it's seen right after it.
    const look = () =>
      setTimeout(() => {
        for (const box of typed) if (!box.isConnected || !box.value.trim()) typed.delete(box)
        setIs(typed.size > 0)
      })
    const type = ({ target }: Event) => {
      if (isText(target)) typed.add(target as HTMLInputElement)
      look()
    }
    document.addEventListener('input', type)
    for (const after of ['click', 'keyup'] as const) document.addEventListener(after, look)
    return () => {
      document.removeEventListener('input', type)
      for (const after of ['click', 'keyup'] as const) document.removeEventListener(after, look)
    }
  }, [])
  return is
}
