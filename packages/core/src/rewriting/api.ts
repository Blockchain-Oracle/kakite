import { type Call, asJson, ask } from '../signing/ask'
import { type RewriteRequest, rewritten } from './contract'

export const rewrite = async ({ text, how, ...call }: Call & RewriteRequest) => (await ask(rewritten, '/api/rewriting', { ...call, ...asJson({ text, how }) })).text
