// Our own server's question about what's in front of someone, as the two apps ask it.
import { localTime } from '../doing/api'
import { type Front, type Look, look } from '../front/contract'
import { asJson, ask, type Call } from '../signing/ask'

/** What does this say, and what do they want from me? */
export const lookAt = ({ front, ...call }: Call & { front: Front }): Promise<Look> => ask(look, '/api/mind/look', { ...call, ...asJson({ front, now: localTime() }) })
