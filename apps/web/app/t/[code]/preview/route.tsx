import { findTalk } from '@kakite/server/talk-link'
import { whereFrom } from '@kakite/server/where-from'
import { linkImage } from '../../../link-image.tsx'

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const talk = await findTalk((await params).code, whereFrom(request.headers.get('x-forwarded-for')))
  return linkImage(!talk || talk === 'wait' || talk.isOver ? undefined : (talk.from ?? ''))
}
