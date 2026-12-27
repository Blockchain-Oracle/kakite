// Development only: test clips from a folder outside the repo.
import { readFile, readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'

const folder = () => process.env.LAB_CLIPS ?? ''

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const clips = folder() ? (await readdir(folder())).filter((file) => file.endsWith('.mp4')).toSorted() : []
  if (name === 'all') return Response.json(clips)
  if (!clips.includes(basename(name))) return new Response(null, { status: 404 })
  return new Response(await readFile(join(folder(), basename(name))), { headers: { 'content-type': 'video/mp4' } })
}
