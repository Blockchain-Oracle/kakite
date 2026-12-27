import { asText } from '@/docs/source'

export const GET = async () => (await asText.serve('/llms.txt')) ?? new Response(null, { status: 404 })
