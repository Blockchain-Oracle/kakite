import { ToFiles } from '@kakite/core/kept/file'
import { filesOf } from '@kakite/server/files'
import { forSomebody } from '@/server/answer.ts'

/** Picking one of several, throwing one away, and bringing it back. It answers how each of them stands now. */
export const POST = forSomebody(async ({ request, who }) => ({
  person: who.id,
  files: await filesOf(who.id).do(ToFiles.parse(await request.json())),
}))
