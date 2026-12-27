import { agentRequest } from '@app/core/agent/contract'
import { SigningError } from '@app/core/signing/contract'
import { runAgent } from '@/server/agent/agent'
import { replyInParts } from '@/server/reply'

export const POST = (request: Request) =>
  replyInParts(request, async (who) => {
    const wanted = agentRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    return runAgent(wanted.data, who, request.signal)
  })
