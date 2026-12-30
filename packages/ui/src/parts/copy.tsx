import { useEffect, useState } from 'react'

const SAYS_SO_MS = 2_000

/** Takes the words along to anywhere else. The label says it worked, in the place you're looking. */
export function Copy({ words, className, what = 'Copy', did: told }: { words: string; className: string; what?: string; did?: () => void }) {
  const [did, setDid] = useState<'copied' | 'not'>()
  useEffect(() => {
    if (!did) return
    const timer = setTimeout(() => setDid(undefined), SAYS_SO_MS)
    return () => clearTimeout(timer)
  }, [did])
  const copy = () => { void navigator.clipboard.writeText(words).then(() => { setDid('copied'); told?.() }, () => setDid('not')) }
  return <button type="button" className={className} onClick={copy}><span role="status">{did ? { copied: 'Copied', not: 'I can’t copy here' }[did] : what}</span></button>
}
