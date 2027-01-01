import { AppName } from '@kakite/core/apps/app'
import { appOf } from '@kakite/server/apps/which-apps'
import { canDo } from '@kakite/server/can-do'
import { forSomebody } from '@/server/answer.ts'

/** One app, and what could be done in it, before they connect it. */
export const GET = forSomebody(async ({ who, at }) => {
  const name = AppName.parse(at.app),
    [app, can] = await Promise.all([appOf(name), canDo(who, name)])
  return { app, can }
})
