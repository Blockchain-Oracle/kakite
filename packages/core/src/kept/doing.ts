// "No, the other one": what that can be about, in the writer's words. The newest thing in front of them, whoever did it.
import { jobLine } from './job-line.ts'
import { askedNow, type Job } from './job.ts'

type Before = { asked: string; said: string }
type InFront = {
  file?:
    | { name: string; asked: string; /** It came from there, and wasn't made here. */ outOf?: string | undefined }
    | undefined
  /** A talk they read, by its name. Or a letter, by how they asked for it. */ reads?:
    | { name: string; isLetter?: true }
    | 'not-kept'
    | undefined
  /** Something they look at and haven't answered yet: how they asked for it, and what it is. */ lies?:
    | Before
    | undefined
  job?: Job | undefined
  /** What a plain rule did, and when. It's over at once, so nothing of it lies there. */ did?:
    | (Before & { at: number })
    | undefined
}
/** Whichever was last. */
export const newerJob = ({ job, did }: Pick<InFront, 'job' | 'did'>) =>
  job && (!did || Date.parse(job.stoodAt) > did.at) ? job : undefined

export function doingNow({ file, reads, lies, job, did }: InFront): Before | undefined {
  if (file)
    return {
      asked: file.asked,
      said: file.outOf
        ? `Showed them the file “${file.name}”, which somebody attached in ${file.outOf}. It’s in front of them now, and they can ask about it.`
        : `Made the file “${file.name}” for them. It’s in front of them now, to look at and change.`,
    }
  if (reads === 'not-kept')
    return {
      asked: 'What did they say?',
      said: 'A talk of theirs has just ended. They haven’t said yet if its words are kept, so you can’t read them. If they ask about it, tell them: press “Keep them” first, then ask me.',
    }
  if (reads?.isLetter)
    return {
      asked: reads.name,
      said: 'Showed them that email. It’s in front of them now, and they can ask about it. Nobody reads an answer to it.',
    }
  if (reads)
    return {
      asked: 'What did they say?',
      said: `They’re reading a talk they kept: “${reads.name}”. It’s in front of them now, and they can ask about it.`,
    }
  if (lies) return lies
  const last = newerJob({ job, did })
  if (last) return { asked: askedNow(last), said: jobLine(last) }
  return did && { asked: did.asked, said: did.said }
}
