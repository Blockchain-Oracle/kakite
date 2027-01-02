// What came with a letter that lies open: its name under the words, and pressed or asked for it lies there in place of the letter. The way back is the letter again.
import { asksAttached, PAPER_KINDS, saysAttached, type PaperKind } from '@kakite/core/inbox/papers'
import type { Thread } from '@kakite/core/inbox/thread'
import { filesIn } from '@kakite/core/inbox/who-wrote'
import { Paperclip } from 'lucide-react'
import { useState } from 'react'
import type { PapersLooks } from '../engine/papers.ts'
import { useEngine } from '../use/provider.tsx'
import { JobIn } from './job.tsx'
import { Attached } from './papers.tsx'
import type { Signable } from './signed-answers.ts'

const ASKS = 'What’s attached?'

export function useAttachedTo(thread: Thread, begun?: (job: string) => void) {
  const engine = useEngine(),
    [its, setIts] = useState<PapersLooks>(),
    /** Somebody reads it to them, and it stands here for as long as that. */ [job, setJob] = useState<string>(),
    [wasOpen, setWasOpen] = useState(false),
    // Only Gmail lets Kakite have what's attached. Elsewhere it's for somebody who thinks.
    can = thread.app === 'gmail',
    open = (kind: PaperKind) => {
      setWasOpen(true)
      setIts(engine.papers.look({ thread: thread.id }, kind, [thread.at], { by: undefined, said: undefined }))
    },
    says = can ? saysAttached(filesIn(thread)) : undefined
  return {
    /** They've been to it and back. */ wasOpen,
    /** “What did she attach?”, signed with the letter in front of them. */
    asks: can
      ? PAPER_KINDS.map((kind): Signable => ({
          says: ASKS,
          hears: (words) => asksAttached(words) === kind,
          does: () => open(kind),
        }))
      : [],
    row: says && (
      <button type="button" className="letter-files" onClick={() => open('any')}>
        <Paperclip size={18} strokeWidth={2.2} aria-hidden />
        <span dir="auto">{says}</span>
      </button>
    ),
    opened: job ? (
      <JobIn key={job} id={job} done={() => setJob(undefined)} />
    ) : its ? (
      <Attached its={its} words={ASKS} begun={begun} look={setJob} isInLetter done={() => setIts(undefined)} />
    ) : undefined,
  }
}
