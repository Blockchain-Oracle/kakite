import { sharedSender } from '@kakite/server/shared'
import { linkImage } from '../../../link-image.tsx'

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  return linkImage(await sharedSender((await params).code))
}
