import { ForgetReceipt } from '@kakite/core/cards/card'
import { forgetReceipt } from '@kakite/server/receipts'
import { forSomebody } from '@/server/answer.ts'

export const POST = forSomebody(async ({ request, who }) =>
  forgetReceipt(who.id, ForgetReceipt.parse(await request.json())),
)
