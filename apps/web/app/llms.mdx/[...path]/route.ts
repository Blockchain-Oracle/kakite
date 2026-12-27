import { asText } from '@/docs/source'

/** `/docs/anything.md` is sent here by next.config.ts. */
export const GET = async (_: Request, { params }: { params: Promise<{ path: string[] }> }) => (await asText.serve(`/${(await params).path.join('/')}`)) ?? new Response(null, { status: 404 })

export const generateStaticParams = async () => (await asText.files()).filter((file) => file.endsWith('.md')).map((file) => ({ path: file.slice(1).split('/') }))
