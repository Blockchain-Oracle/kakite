// For a browser that's too old to draw Kakite. So it's one plain page, with nothing in it that an old browser wouldn't know.
import { NextResponse } from 'next/server'

const NEWEST = [
  ['Chrome', 'https://www.google.com/chrome/'],
  ['Safari', 'https://support.apple.com/102665'],
  ['Firefox', 'https://www.mozilla.org/firefox/'],
]
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kakite</title><style>
body{margin:0;padding:9vh 24px;font:19px/1.5 system-ui,-apple-system,sans-serif;color:#12191a;background:#fff}
div{max-width:620px;margin:0 auto}h1{margin:0 0 10px;font-size:42px;line-height:1.08;letter-spacing:-.03em}
a{display:block;padding:18px 0;border-top:1px solid #d3dcd9;color:#12191a;font-weight:600;text-decoration:none}a:hover{text-decoration:underline}p{margin:0 0 26px;color:#40504e}
</style></head><body><div><h1>This browser is too old for me.</h1><p>The newest one works. It’s free.</p>${NEWEST.map(([name, address]) => `<a href="${address}">Get the newest ${name}</a>`).join('')}</div></body></html>`

export const GET = () => new NextResponse(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8' } })
