// What a job is about, small: the picture it made, or the app it's in.
import type { MadeFile } from '@kakite/core/kept/file'
import type { Job } from '@kakite/core/kept/job'
import { madeNow } from '@kakite/core/kept/made'
import { Look } from './made.tsx'
import { JobMark } from './saved-mark.tsx'

export function JobPicture({ job, files }: { job: Job; files: MadeFile[] }) {
  const [first] = madeNow(job, files)?.of ?? []
  return first ? <Look file={first} /> : <JobMark job={job} />
}
