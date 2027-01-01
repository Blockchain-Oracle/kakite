// The job that can be seen here right now. Whatever shows it says so, and says when it doesn't any more: a line about it isn't the job itself, so it goes on beside that.
import { useCallback, useState } from 'react'

export function useViewed(whenShown?: (job: string) => void) {
  const [viewed, setViewed] = useState<string>()
  const inView = useCallback(
    (job: string) => {
      whenShown?.(job)
      setViewed(job)
      return () => setViewed((now) => (now === job ? undefined : now))
    },
    [whenShown],
  )
  return { viewed, inView }
}
