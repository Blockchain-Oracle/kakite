// Your words, and a way to put each one right without doing the rest again.
import { useState } from 'react'
import { Reply } from '../parts/reply.tsx'
import type { Doubt } from './signing.tsx'
import { useShape } from './shape.tsx'
import { typeHere } from '../parts/focus.ts'

/** Fewer words than this are a word or a name, not a sentence. */
const WHOLE_SENTENCE = 4
const bare = (word: string) => word.replaceAll(/^[^\p{L}\p{N}$]+|[^\p{L}\p{N}%]+$/gu, '')

const wordsIn = (text: string) => text.toLowerCase().split(/\s+/).map(bare).filter(Boolean)

/** Asked for one word, people often sign the whole sentence again. Then it takes the place of every sentence it's a new version of. */
function sayAgain(words: string, said: string) {
  const now = new Set(wordsIn(said))
  if (now.size < WHOLE_SENTENCE) return undefined
  const sentences = words.match(/[^.!?]+[.!?]*\s*/g) ?? []
  const isAgain = (one: string) => { const its = wordsIn(one); return its.filter((word) => now.has(word)).length >= its.length / 2 }
  const first = sentences.findIndex(isAgain), last = sentences.findLastIndex(isAgain)
  return first < 0 ? undefined : [...sentences.slice(0, first), `${said.trim()} `, ...sentences.slice(last + 1)].join('').trim()
}

/** One word becomes another. What stood around it stays: "Friday." turns into "Monday." */
export function putIn(words: string, at: number, said: string) {
  const parts = words.split(/(\s+)/), old = parts[at] ?? '', core = bare(old)
  let now = said.trim().replace(/[.!?]+$/, '')
  // A word signed by itself comes back as a sentence, with a capital. In the middle of yours it's only a word.
  if (/^\p{Ll}/u.test(core) && /^\p{Lu}\p{Ll}/u.test(now)) now = now.charAt(0).toLowerCase() + now.slice(1)
  parts[at] = core ? old.replace(core, () => now) : now
  return parts.join('').replaceAll(/[^\S\n]{2,}/g, ' ').trim()
}

type Props = { small?: string; words: string; doubt?: Doubt | undefined; change: (words: string) => void }

export function YourWords({ small, words, doubt, change }: Props) {
  const { sign } = useShape()
  const [picked, setPicked] = useState<number>()
  const [typed, setTyped] = useState<string>()
  const parts = words.split(/(\s+)/)
  const shut = () => { setPicked(undefined); setTyped(undefined) }
  const put = (said: string) => { if (picked !== undefined && said.trim()) change(sayAgain(words, said) ?? putIn(words, picked, said)); shut() }
  const old = picked === undefined ? '' : bare(parts[picked] ?? '')

  return (
    <Reply small={small} more={
      <>
        {picked !== undefined && typed === undefined && (
          <div className="gap">
            <button type="button" className="dark white" onClick={() => sign({ says: `Only “${old}”`, got: put })}>Sign it again</button>
            <button type="button" className="dark" onClick={() => setTyped(old)}>Type it</button>
          </div>
        )}
        {typed !== undefined && (
          <form className="gap retype" onSubmit={(sent) => { sent.preventDefault(); put(typed) }}>
            <input aria-label={`Instead of “${old}”`} value={typed} ref={typeHere} autoComplete="off" onChange={(now) => setTyped(now.target.value)} onKeyDown={(press) => { if (press.key === 'Escape') { press.preventDefault(); shut() } }} />
            <button type="submit" className="dark white">That’s it</button>
          </form>
        )}
        {doubt && picked === undefined && (
          <>
            <p className="fine">I read it twice, and got two answers. Did you sign “{doubt.other}”?</p>
            <div className="gap"><button type="button" className="dark white" onClick={() => change(doubt.other)}>Yes, that</button><button type="button" className="dark" onClick={() => change(words)}>No, it’s right</button></div>
          </>
        )}
      </>
    }>
      <span className="fixes">
        {parts.map((part, at) => (part.trim() ? <button key={at} type="button" className={doubt?.words.includes(bare(part)) ? 'unsure' : undefined} aria-pressed={picked === at} onClick={() => { setTyped(undefined); setPicked(picked === at ? undefined : at) }}>{part}</button> : part))}
      </span>
    </Reply>
  )
}
