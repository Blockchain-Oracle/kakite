import { macFile } from '@/server/mac-files'

const answer = async (request: Request, { params }: RouteContext<'/mac/[file]'>) => macFile((await params).file, request)

export { answer as GET, answer as HEAD }
