// The quiet pages beside the big one: leaving the list, and an address that isn't there.
const safe = (words: string) => words.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const page = (title: string, inside: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#d3e0dc"><meta name="robots" content="noindex">
<title>${title} · Kakite</title>
<link rel="icon" href="/app/a/kakite.svg"><link rel="stylesheet" href="/pages.css">
</head>
<body>
<header><a class="logo" href="/"><i></i>Kakite</a></header>
<main>
${inside}
</main>
</body>
</html>
`

export const leaving = (id: string) =>
  page(
    'Leave the list',
    `<h1>Leave the list?</h1>
<form method="post" action="/off/${safe(id)}"><button>Take me off</button></form>
<p class="soft">Your address is deleted right away.</p>`,
  )

export const left = page(
  'You’re off the list',
  `<h1>You’re off the list.</h1>
<p class="soft">Your address is deleted.</p>
<p><a class="button" href="/">Back to Kakite</a></p>`,
)

export const lost = page(
  'Not here',
  `<h1>There’s nothing here.</h1>
<p><a class="button" href="/">Go to Kakite</a></p>`,
)
