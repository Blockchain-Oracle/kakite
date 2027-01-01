import { ToJobs } from '@kakite/core/kept/job'
import { jobsOf } from '@kakite/server/kept/changing-a-job'
import { forSomebody } from '@/server/answer.ts'

/** Asking for something, answering its question, stopping it, taking it back. It answers how that job stands now. */
export const POST = forSomebody(async ({ request, who }) => ({
  person: who.id,
  jobs: await jobsOf(who.id).do(ToJobs.parse(await request.json())),
}))
