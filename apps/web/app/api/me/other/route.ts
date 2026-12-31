import { OtherAsked, otherAccount } from '@kakite/server/together'
import { forSomebody } from '@/server/answer.ts'
import { auth } from '@/server/auth.ts'

/** What's in another account of theirs, and putting it together with this one. */
export const POST = forSomebody(async ({ request, who }) =>
  otherAccount(auth(), who, OtherAsked.parse(await request.json())),
)
