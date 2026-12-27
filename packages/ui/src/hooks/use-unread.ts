import { useEffect, useState } from 'react'
import { forgetUnread, lastUnread, type Unread } from '@app/core/kept/unread'

/** Something you signed that was never read, because the page or the app went away. Looked for once. */
export function useUnread() {
  const [unread, setUnread] = useState<Unread>()
  useEffect(() => {
    let isHere = true
    void lastUnread().then((found) => isHere && setUnread(found), () => {})
    return () => void (isHere = false)
  }, [])
  const forget = () => {
    setUnread(undefined)
    void forgetUnread().catch(() => {})
  }
  return [unread, forget] as const
}
