// Everything they kept, as one ordinary page that opens on any computer, with the films beside it. It asks nothing of the internet.

export type Entry = {
  when: string
  title?: string
  /** A paragraph each. Theirs and other people's words, exactly as they were kept. */
  text: readonly string[]
  /** Small print: where it went, whose words they are. */
  notes?: readonly string[]
  /** Where its film is, from this page. */
  film?: string
}
export type Section = { title: string; entries: readonly Entry[] }

const SPECIAL: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
/** Anyone's message can be in here, so none of it may ever be read as part of the page. */
const safe = (text: string) => text.replaceAll(/[&<>"']/g, (sign) => SPECIAL[sign] ?? sign)
const pathTo = (film: string) => safe(film.split('/').map(encodeURIComponent).join('/'))

const STYLE = `
body { margin: 0; background: #fff; color: #1b131c; font: 1.125rem/1.6 "DM Sans", system-ui, sans-serif }
main { max-width: 42rem; margin: 0 auto; padding: 4rem 1.25rem 6rem }
h1 { margin: 0; font-size: 2.75rem; line-height: 1.1; letter-spacing: -0.04em }
h2 { margin: 4rem 0 0; font-size: 1.75rem; letter-spacing: -0.03em }
h3 { margin: 0; font-size: 1.125rem }
nav { display: flex; flex-wrap: wrap; gap: 0.5rem 1.5rem; margin-top: 1.5rem }
a { color: inherit; font-weight: 600; text-underline-offset: 0.2em }
article { padding: 1.25rem 0; border-bottom: 1px solid #e6d8df; break-inside: avoid }
time, small { display: block; color: #51434c; font-size: 0.9375rem }
p { margin: 0.25rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere }
video { display: block; width: 100%; max-height: 24rem; margin-top: 0.75rem; border-radius: 1.25rem; background: #ffe7f1 }
`

const entryOf = ({ when, title, text, notes = [], film }: Entry) =>
  `<article><time>${safe(when)}</time>${title ? `<h3>${safe(title)}</h3>` : ''}${text.map((part) => `<p>${safe(part)}</p>`).join('')}${notes.map((note) => `<small>${safe(note)}</small>`).join('')}${film ? `<video controls muted playsinline preload="metadata" src="${pathTo(film)}"></video>` : ''}</article>`

export function pageOf({ title, saved, language, sections }: { title: string; saved: string; language: string; sections: readonly Section[] }) {
  const full = sections.filter(({ entries }) => entries.length > 0)
  return `<!doctype html>
<html lang="${safe(language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; media-src 'self' file:">
<title>${safe(title)}</title>
<style>${STYLE}</style>
</head>
<body><main>
<h1>${safe(title)}</h1>
<small>${safe(saved)}</small>
<nav>${full.map((section, i) => `<a href="#part-${i}">${safe(section.title)}</a>`).join('')}</nav>
${full.map((section, i) => `<section id="part-${i}"><h2>${safe(section.title)}</h2>\n${section.entries.map(entryOf).join('\n')}</section>`).join('\n')}
</main></body>
</html>
`
}

/** A name every computer takes, and no two alike, so a film's English can have the same name as the film. */
export function namer() {
  const taken = new Set<string>()
  return (wanted: string, ending: string) => {
    const base = wanted.replaceAll(/[\p{Cc}/\\:*?"<>|]+/gu, ' ').replaceAll(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 80).trim() || 'film'
    let name = base
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base} ${i}`
    taken.add(name.toLowerCase())
    return `${name}.${ending}`
  }
}
