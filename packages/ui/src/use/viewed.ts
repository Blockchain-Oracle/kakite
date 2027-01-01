// The job that can be seen here right now. Whatever shows it says so, and says when it doesn't any more: a line about it isn't the job itself, so it goes on beside that.
import { useCallback, useState } from 'react'

export function useViewed(whenShown?: (job: string) => void) {
  const [viewed, setViewed] = useState<string>(),
    /** They stand there too, inside of something else. */ [parts, setParts] = useState<readonly string[]>([])
  const inView = useCallback(
    (job: string, isPart = false) => {
      if (isPart) {
        setParts((all) => [...all, job])
        return () => setParts((all) => all.filter((one) => one !== job))
      }
      whenShown?.(job)
      setViewed(job)
      return () => setViewed((now) => (now === job ? undefined : now))
    },
    [whenShown],
  )
  return { viewed, parts, inView }
}
