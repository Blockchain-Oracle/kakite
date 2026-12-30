import { sharedSender } from '@kakite/server/shared'
import { faceOf } from '@kakite/ui/parts/face'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

const size = { width: 1200, height: 630 }
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }

// The renderer may fetch missing glyphs or emoji over the network. Pass
// only one locally supported initial. The guest page keeps the full name.
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const name = await sharedSender((await params).code)
  if (name === undefined) return new Response(null, { status: 404, headers })
  const { initial, colour } = faceOf(name)
  const letter = initial?.normalize('NFD').replace(/\p{M}/gu, '')
  const known = letter && /^[A-Z0-9]$/.test(letter)
  const icon = known ? undefined : await readFile(join(process.cwd(), 'app/icon.svg'), 'base64')
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'radial-gradient(ellipse at 70% 20%, #dfe9e6, #c4d7d1)' }}>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: 420, height: 420, borderRadius: 210, backgroundColor: known ? colour : 'transparent', color: 'white', fontSize: 255 }}>
        {known ? letter : <img width={420} height={420} alt="" src={'data:image/svg+xml;base64,' + icon} />}
      </div>
    </div>,
    { ...size, headers },
  )
}
