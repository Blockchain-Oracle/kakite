// The page's own worker. It does two things and nothing else:
// takes what a phone shares to the app, and keeps the pages so they open without a connection.
// What the server is asked (/api) never comes past here. Names shared with packages/core/src/shared/box.ts.
const PAGES = 'pages'
const PARTS = 'parts'
const BOX = 'shared'

const PLACES = ['/try', '/read', '/videos', '/calls', '/kept', '/words']
const LANGUAGES = ['', '/es', '/fr', '/pt']
const HOMES = new Map(LANGUAGES.map((language) => [language || '/', `${language}/try`]))
const ALL = new Set(LANGUAGES.flatMap((language) => PLACES.map((place) => language + place)))
const languageOf = (path) => LANGUAGES.find((language) => language && path.startsWith(`${language}/`)) ?? ''

/** Scripts, styles and letters. Their address changes when they do, so a kept one is always right. */
const SCRIPTS = '/_next/static/'
/** Flags, and the people standing still. A kept one is only for when there's no connection. */
const isPicture = (path) => /^\/(flags|signers)\/[\w-]+\.(svg|webp)$/.test(path)
/** Everything of ours a page names. */
const NAMED = /\/_next\/static\/[\w./~-]+\.\w+|\/(?:flags|signers)\/[\w-]+\.(?:svg|webp)/g
const MOST_PARTS = 400
/** With a line this bad, the page we have is better than a blank one. */
const PATIENCE_MS = 5_000

const TO_SHARE = new Set(LANGUAGES.map((language) => `${language}/share`))
const isVideo = ({ type, name }) => type.startsWith('video/') || /\.(mov|mp4|m4v|webm|mkv|3gp)$/i.test(name)

/** Keeps what was shared on this device and opens the job it's for. Nothing is started. */
async function takeIn(request) {
  const language = languageOf(new URL(request.url).pathname)
  const open = (place) => Response.redirect(new URL(`${language}/${place}`, self.location.origin), 303)
  try {
    const form = await request.formData()
    const files = form.getAll('file').filter((file) => file instanceof File && file.size > 0)
    const video = files.find(isVideo)
    const file = video ?? files[0]
    const [title, text, url] = ['title', 'text', 'url'].map((name) => String(form.get(name) ?? ''))
    await caches.delete(BOX)
    const box = await caches.open(BOX)
    if (file) await box.put('/shared/file', new Response(file, { headers: { 'content-type': file.type || 'application/octet-stream' } }))
    await box.put('/shared/about', Response.json({ title, text, url, name: file?.name, many: files.length }))
    return open(video ? 'videos#shared' : 'read#shared')
  } catch {
    // Most likely the phone is full.
    await caches.delete(BOX).catch(() => {})
    return open('read#share-lost')
  }
}

/** Keeps a page with everything it names. True when some of that was new: then there's a newer version of all of them. */
async function keepPage(path, answer) {
  if (!answer.ok || answer.redirected) return false
  const names = new Set((await answer.clone().text()).match(NAMED))
  const parts = await caches.open(PARTS)
  const missing = []
  for (const name of names) if (!(await parts.match(name))) missing.push(name)
  await Promise.all(missing.map((name) => parts.add(name)))
  // Last, so a page is never kept without what it needs.
  await (await caches.open(PAGES)).put(path, answer)
  return missing.length > 0
}

async function keepAll(language, { again }) {
  const pages = await caches.open(PAGES)
  for (const path of PLACES.map((place) => language + place)) if (again || !(await pages.match(path))) await keepPage(path, await fetch(path))
  const parts = await caches.open(PARTS)
  const names = await parts.keys()
  await Promise.all(names.slice(0, Math.max(0, names.length - MOST_PARTS)).map((name) => parts.delete(name)))
}

/** Always today's page when there's a line. */
async function openPage(event, path) {
  const kept = await caches.match(path, { cacheName: PAGES })
  const fresh = (async () => (await event.preloadResponse) ?? fetch(event.request))()
  const saved = fresh.then(async (answer) => {
    if (ALL.has(path) && (await keepPage(path, answer.clone()))) await keepAll(languageOf(path), { again: true })
  })
  event.waitUntil(saved.catch(() => {}))
  if (!kept) return fresh.catch(() => elsewhere(path))
  const { promise: late, resolve } = Promise.withResolvers()
  const timer = setTimeout(() => resolve(kept), PATIENCE_MS)
  return Promise.race([fresh.catch(() => kept), late]).finally(() => clearTimeout(timer))
}

/** A page they haven't been to leads to one that's here. */
async function elsewhere(path) {
  const start = HOMES.get(path) ?? `${languageOf(path)}/try`
  return start !== path && (await caches.match(start, { cacheName: PAGES })) ? Response.redirect(new URL(start, self.location.origin)) : Response.error()
}

async function openPart(request) {
  const kept = await caches.match(request, { cacheName: PARTS })
  if (kept) return kept
  const answer = await fetch(request)
  if (answer.ok) await (await caches.open(PARTS)).put(request, answer.clone()).catch(() => {})
  return answer
}

async function openPicture(request) {
  const parts = await caches.open(PARTS)
  const fresh = await fetch(request).catch(() => undefined)
  if (!fresh) return (await parts.match(request)) ?? Response.error()
  if (fresh.ok) await parts.put(request, fresh.clone()).catch(() => {})
  return fresh
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(Promise.all([self.clients.claim(), self.registration.navigationPreload?.enable()])))

self.addEventListener('message', (event) => {
  if (typeof event.data?.keep === 'string') event.waitUntil(keepAll(languageOf(event.data.keep), { again: false }).catch(() => {}))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (origin !== self.location.origin) return
  if (request.method === 'POST' && TO_SHARE.has(pathname)) return event.respondWith(takeIn(request))
  if (request.method !== 'GET') return
  if (request.mode === 'navigate' && (ALL.has(pathname) || HOMES.has(pathname))) event.respondWith(openPage(event, pathname))
  else if (pathname.startsWith(SCRIPTS)) event.respondWith(openPart(request))
  else if (isPicture(pathname)) event.respondWith(openPicture(request))
})
