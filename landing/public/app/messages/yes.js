// Your yes, to press. Nothing here is the real app: films stand in for you, and nothing is sent anywhere.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
const root = document.documentElement, stage = $('#stage'), you = $('#you'), inn = $('#in'), pic = $('#pic'), whois = $('#whois'), hint = $('#hint')
let Z = 1 // in a narrow window the whole screen gets smaller, like a picture of a screen. Places are measured as if it weren't
const rect = (n) => { const r = n.getBoundingClientRect(), o = {}; for (const k of ['left', 'top', 'right', 'bottom', 'width', 'height']) o[k] = r[k] / Z; return o }
function room() { const w = innerWidth, h = innerHeight, small = w < 1000; if (document.documentElement.dataset.view === 'phone') { Z = Math.min(1.3, w / 390); Object.assign(stage.style, { inset: 'auto', left: 0, top: 0, width: w / Z + 'px', height: h / Z + 'px', transform: `scale(${Z})`, transformOrigin: '0 0' }); return } Z = small ? w / 1000 : 1; Object.assign(stage.style, small ? { inset: 'auto', left: 0, top: Math.max(0, (h - 660 * Z) / 2) + 'px', width: '1000px', height: Math.min(660, h / Z) + 'px', transform: `scale(${Z})`, transformOrigin: '0 0' } : { inset: '', left: '', top: '', width: '', height: '', transform: '' }) }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, src = (p) => window.FILES?.[p] ?? p, nap = (ms) => new Promise((ok) => setTimeout(ok, ms))

// ---------- movement: the same springs as in step 1 ----------
function spring(k, c, secs) { const w = Math.sqrt(k), z = c / (2 * w), d = w * Math.sqrt(1 - z * z), n = 36; return `linear(${Array.from({ length: n + 1 }, (_, i) => { const t = i / n * secs; return i === n ? 1 : (1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t))).toFixed(4) }).join(',')})` }
const SPRING = spring(400, 30, .46), SLOW = spring(170, 21, .7)
root.style.setProperty('--spring', SPRING); root.style.setProperty('--st', '.46s')

// ---------- somebody filmed: a still first, then the film once it really has a picture ----------
class Person {
  constructor(el) { this.el = el; this.films = {}; this.n = el.dataset.who; this.now = ''; this.still = el.appendChild(Object.assign(new Image(), { src: src(`/app/a/rest${this.n}.webp`), alt: '', className: 'on' })) }
  film(id) { if (this.films[id]) return this.films[id]; const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', loop: /^rest/.test(id) }); v.src = src(`/app/a/${id}.${/Chrome|Firefox/.test(navigator.userAgent) ? 'webm' : 'mov'}`); this.el.append(v); return this.films[id] = v }
  show(id) { this.still.classList.toggle('on', !id); for (const k in this.films) { this.films[k].classList.toggle('on', k === id); if (k !== id) this.films[k].pause() } }
  first(v) { return v.play().then(() => new Promise((r) => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(r) : requestAnimationFrame(r))) }
  play(id) { this.now = id; const v = this.film(id); v.currentTime = 0; return new Promise((over) => { v.onended = () => { if (this.now === id) this.rest(); over() }; this.first(v).then(() => this.now === id && this.show(id), over) }) }
  rest() { this.now = ''; if (calm) return this.show(''); const id = 'rest' + this.n; this.now = id; const v = this.film(id); this.first(v).then(() => this.now === id && this.show(id), () => {}) }
  hold(yes) { const v = this.films[this.now]; if (v) yes ? v.pause() : v.play() }
  stop() { this.now = ''; for (const k in this.films) this.films[k].pause() }
}
const cam = new Person($('#cam')), signer = new Person($('#signer')); $('#other').innerHTML = `<img class="on" src="${src('/app/a/rest1.webp')}" alt="">`

// ---------- the line is Kakite: it moves as much as your hands really do ----------
const N = 26, wave = Array(N).fill(0), path = $('#hand path'); let phase = 0
;(function draw() {
  const v = cam.films[cam.now], l = LEVELS[cam.now], level = v && l && !v.paused ? Math.min(1, (l[Math.floor(v.currentTime * 30)] ?? 0) / 3) : 0
  wave.push(wave.at(-1) + (level - wave.at(-1)) * .35); wave.shift(); phase += .22
  const few = you.dataset.size === 'small' ? .5 : 1.15, y = (i) => 13 + Math.sin(i * few - phase) * wave[i] * 11, x = (i) => i / (N - 1) * 196 + 2
  let d = `M${x(0)} ${y(0)}`; for (let i = 1; i < N; i++) d += `Q${x(i - 1)} ${y(i - 1)} ${(x(i - 1) + x(i)) / 2} ${(y(i - 1) + y(i)) / 2}`
  path.setAttribute('d', d); requestAnimationFrame(draw)
})()

// ---------- what you can sign here ----------
const SAY = { // `at`: where you are when you sign it. A sentence without a film says so
  home: { say: 'I’m on my way home.', films: [['d3', 'I’m on my way home.']] },
  dad: { say: 'Tell my dad I will be late.', films: [['e7', 'Tell my dad I will be late.']], to: 'dad' },
  both: { say: 'Tell him I’ll come, and put dinner in my calendar.', films: [['a2', 'Tell him I’ll come, and put dinner in my calendar.']], safe: 'I’ll come.', at() { front('whatsapp'); openChat('daniel') } },
  mail: { say: 'Check my Gmail.', films: [['', 'Check my Gmail.']], cmd: 'mail' },
  fine: { say: 'Yes, that’s fine.', films: [['u9', 'Yes, that’s fine.']], cmd: 'fine' },
  letter: { say: 'A whole letter', films: [['u5', 'Good morning, how are you?'], ['u7', 'Can you help me move my table?'], ['u10', 'Thank you for your help.']], at() { write('sam', 'Moving my table'); front('gmail') } },
  shorter: { say: 'Make it shorter.', films: [['u2', 'Make it shorter.']], cmd: 'shorter' },
  send: { say: 'Send.', films: [['s1', 'Send.']], cmd: 'send' },
}
const ALSO = { // only under "What if"
  launch: { films: [['', 'Tell everyone in launch I need one more day.']], to: 'launch' },
  three: { films: [['', 'Tell Maya, Tola and Sam I need one more day.']], rows: ['maya', 'tola', 'sam'] },
  gone: { films: [['', 'Delete my last message.']], cmd: 'gone' },
}
const WHO = { mom: ['Mom', 'M', '#a4532f'], dad: ['Dad', 'D', '#6b5a1e', 'dad@example.com'], work: ['Dad, work', 'D', '#33658a'], tola: ['Tola', 'T', '#5b4b9a', 'tola@example.com'], daniel: ['Daniel', 'D', '#0b7a75', 'daniel@example.com'], sam: ['Sam', 'S', '#33658a', 'sam@example.com'], maya: ['Maya', 'M', '#a4532f', 'maya@example.com'], launch: ['#launch', '#', '#4a154b'], family: ['Family', 'F', '#33658a'] }
const NAME = { whatsapp: 'WhatsApp', slack: 'Slack', gmail: 'Gmail', notes: 'Notes', signin: 'Chrome', finder: 'Finder', calendar: 'Calendar' }, ICON = { whatsapp: 'whatsapp-icon.svg', slack: 'slack.svg', gmail: 'gmail.svg', calendar: 'calendar.svg' }
const LETTER = 'Good morning, how are you? Can you help me move my table? Thank you for your help.', SHORT = 'Good morning! Can you help me move my table? Thank you.'
const CARDS = { dad: { app: 'whatsapp', text: 'I’ll be late.' }, maya: { app: 'slack', text: 'Yes, that’s fine.' }, launch: { app: 'slack', text: 'I need one more day.' } }
const MAIL = [ // what "Check my Gmail" finds: from people. Codes, adverts and newsletters only if you ask for them
  { who: 'tola', about: 'Photos from Sunday', says: 'The light was so good. Which ones do you want?', at: '16:20' },
  { who: 'maya', about: 'Lunch on Friday', says: 'Does one o’clock work? The place by the river.', at: '11:37' },
  { who: 'daniel', about: 'Saturday at 7', says: 'My brother is cooking.', at: '28 Dec' },
]
const make = (k, o = {}) => ({ who: k, ...CARDS[k], id: Math.random().toString(36).slice(2), state: '', ...o })
const logo = (n) => `<img src="${src('../a/' + ICON[n])}" alt="">`, ico = (n) => `<i class="ico" style="--ico:url(${src(`/app/a/i-${n}.svg`)})"></i>`
const SEEN = new Set(['daniel', 'mom', 'dad', 'tola', 'maya', 'priya']), pic_ = (k) => SEEN.has(k) ? `;background-image:url(${src('/app/a/p-' + k + '.jpg')})` : '', first_ = (k) => SEEN.has(k) ? '' : WHO[k][1] // the picture they have in Gmail. Who has none is their first letter
const face = (k, app) => `<span class="who" data-who-is="${k}" style="--f:${WHO[k][2]}${pic_(k)}">${first_(k)}${app ? logo(app) : ''}</span>`

// ---------- the shape: three sizes, and whatever it has to say. It measures itself ----------
let size = 'line', mode = '', saying = 0, camera = false, away = false, held = false, signing = false, run = 0, wide = 0, asleep = false
let at = null, clip = '', tab = 'sheet', idle, wait, card = null, going = null, later = [], done = [] // later: whose words wait for your yes. done: what was done at once
const mac = () => root.dataset.on === 'mac', floats = () => !mac() && tab !== 'sheet', page = $('#page')
function shape(to, kind = '', html = '', w = 340) { saying++; size = to; mode = kind; you.dataset.size = to; you.dataset.kind = kind; inn.classList.toggle('quick', kind === 'words'); inn.classList.remove('left'); inn.innerHTML = html; wide = w; fit() }
const icons = () => (onPage() || mode === 'card' ? 0 : later.length) + done.length
function fit() {
  const f = floats(); you.classList.toggle('floats', f); if (mode === 'words') $$('.said-by-you', inn).forEach((p) => p.scrollTop = 1e6)
  const top = mac() ? 34 : 0, has = inn.childNodes.length > 0, n = Math.min(4, icons()), big = size === 'big'
  if (f) {
    you.dataset.size = camera && !has ? 'big' : size; you.classList.toggle('gone', !camera && !asleep)
    for (const [k, v] of [['--W', '300px'], ['--H', '248px'], ['--in', '264px'], ['--ph', (has ? 118 : 150) + 'px'], ['--jobs', n]]) you.style.setProperty(k, v)
    inn.style.top = (asleep ? 136 : big ? 192 : 80) + 'px'; you.style.translate = ''; return
  }
  you.classList.remove('gone'); you.dataset.size = size; you.style.removeProperty('--ph'); you.style.right = you.style.top = ''
  let W = big ? 252 : size === 'small' ? (mac() ? 292 + n * 30 : 172) : mac() ? 196 : 104, H = big ? top + 200 : size === 'small' ? (mac() ? 34 : 45) : mac() ? 34 : 15
  const from = big ? top + 196 : size === 'small' ? (mac() ? 48 : 50) : top + 12
  if (has) { W = Math.min(stage.clientWidth - 46, Math.max(W, wide + 36)); inn.style.setProperty('--in', W - 36 + 'px'); inn.style.top = from + 'px'; H = from + inn.offsetHeight + 17 }
  const shift = mac() && size === 'small' && !has ? n * 15 : 0
  for (const [k, v] of [['--W', W + 'px'], ['--H', H + 'px'], ['--r', (has ? 28 : big ? 30 : size === 'small' && !mac() ? 18 : size === 'line' && !mac() ? 10 : 13) + 'px'], ['--jobs', mac() ? n : 0]]) you.style.setProperty(k, v)
  you.style.translate = `calc(-50% + ${shift}px) 0`; pile(W, H)
}
// ---------- the pile: what else waits lies behind the card, like Sonner's messages (MIT, Emil Kowalski): each one 5% smaller, three at most, and they spread when you go over them ----------
const heap = $('#pile'), TALL = 66, PEEK = 11, GAP = 8; let side = null, wideOpen = false, every = false, closing // side: what the same sentence already did
const names = (c) => c.rows ? c.rows.map((r) => WHO[r.who][0]).join(', ') : WHO[c.who][0]
function pile(W, H) {
  const on = mac() && mode === 'card' && card, all = on ? [...(side ? [side] : []), ...later.toReversed()] : [], some = every ? all : all.slice(0, 2), more = all.length - some.length
  if (W) { heap.style.width = W + 'px'; heap.style.setProperty('--H', H + 'px') } if (!all.length) wideOpen = every = false; heap.classList.toggle('open', wideOpen)
  const now = new Map([...heap.children].map((n) => [n.dataset.id, n]))
  some.forEach((c, i) => { let n = now.get(c.id); now.delete(c.id); const h = c.icon ? `<span class="who app">${c.icon}</span><span><b>${c.text}</b></span>${c.over ? '' : undo('undid')}` : `${face(c.who ?? c.rows[0].who, c.app ?? c.rows[0].app)}<span><b>${names(c)}</b><small>${esc(c.text ?? c.rows[0].text)}</small></span>`
    if (!n) { n = document.createElement(c.icon ? 'div' : 'button'); n.className = 'back'; n.dataset.id = c.id; if (!c.icon) n.dataset.do = 'again'; heap.append(n) } if (n.was !== h) { n.innerHTML = h; n.was = h }
    n.style.setProperty('--i', i + 1); n.style.zIndex = 9 - i })
  let m = now.get('more'); now.delete('more'); if (more || all.length && !wideOpen) { if (!m) { m = Object.assign(document.createElement('button'), { className: 'others' }); m.dataset.id = 'more'; m.dataset.do = 'rest'; heap.append(m) } m.textContent = (wideOpen ? more : all.length) + ' more'; m.style.setProperty('--i', some.length + 1) } else m?.remove()
  now.forEach((n) => n.remove())
}
const open_ = (yes) => { clearTimeout(closing); if (yes) { if (heap.children.length && !wideOpen) { wideOpen = true; pile() } } else closing = setTimeout(() => { wideOpen = every = false; pile() }, 240) }
for (const n of [heap, you]) { n.addEventListener('pointerover', () => open_(true)); n.addEventListener('pointerleave', () => open_(false)) } heap.addEventListener('focusin', () => open_(true)); heap.addEventListener('focusout', () => open_(false))
const dinner = () => ({ id: 'dinner', icon: logo('calendar'), text: 'Dinner, Saturday 19:00' })
const settle = () => { if (!card && side) { const s = side; side = null; pic.className = 'pic'; return tell(row(`<span class="who app">${s.icon}</span>`, s.text, 'undid'), { ms: 5000, w: 330, kind: 'ask' }) } pic.className = 'pic'; whois.textContent = 'You'; if (card && !onPage()) showCard(); else { shape(camera ? 'small' : 'line'); if (card) showCard() } }
function tell(html, { ms = 4000, w = 300, kind = 'says', to = camera ? 'small' : 'line' } = {}) { shape(to, kind, html, w); const id = saying, go = () => { if (id !== saying) return; you.matches(':hover') && kind === 'ask' ? setTimeout(go, 900) : settle() }; if (ms) setTimeout(go, ms) }
const pills = (list, c = '') => `<div class="pills ${c}">${list.map(([d, l, x = '']) => `<button data-do="${d}" ${x}>${l}</button>`).join('')}</div>`, line = (s, c = '') => `<p class="tells ${c}">${s}</p>`
const mine = (s, c = '') => `<p class="said-by-you ${c}"><span class="all">${s}</span></p>`
const clock = () => { const id = run; return (ms) => new Promise((ok) => setTimeout(() => id === run && ok(), ms)) } // stops for good when something new begins
const quiet = () => { clearTimeout(idle); if (camera) idle = setTimeout(byItself, 40000) }
function open() { camera = true; asleep = false; away = false; cam.rest(); if (card && !onPage()) shape('small'); else shape('big'); if (card) showCard(); quiet() }
function close() { run++; asleep = false; signing = false; buttons(); you.classList.remove('reads'); camera = held = false; cam.stop(); signer.stop(); pic.className = 'pic'; clearTimeout(idle); if (going) takeBack(true); if (card && !onPage()) { later.push(card); card = null; faces() } shape('line') }
async function byItself() { if (signing || going || !camera) return quiet(); if (card && !onPage()) { DO.later(); await nap(700) } close(); if (floats()) { asleep = true; shape('line', 'sleep', line('Click, and I look again.')) } }

// ---------- words on their way ----------
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), split = (s) => esc(s).split(/(\s+)/).map((w) => /\S/.test(w) ? `<span class="w">${w}</span>` : w).join('')
const rects = (el = inn, q = '.said-by-you i.on, .w') => $$(q, el).map((n) => Object.assign(rect(n), { text: n.textContent, font: getComputedStyle(n).font, color: getComputedStyle(n).color })).filter((r) => r.width), fly = $('#fly')
function clone(text, r, style) { const s = document.createElement('span'), o = rect(stage); s.textContent = text; Object.assign(s.style, { left: r.left - o.left + 'px', top: r.top - o.top + 'px', lineHeight: r.height + 'px', ...style }); fly.append(s); return s }
function gather(from, to, { gap = 26, ms = 460, color } = {}) { // words go up into an app, or into somebody's picture
  if (calm || !from.length) return nap(0); const step = Math.min(gap, 420 / from.length)
  return Promise.all(from.map((r, i) => { const s = clone(r.text, r, { font: r.font, lineHeight: r.height + 'px', color: color ?? r.color, webkitTextFillColor: color ?? r.color }); return s.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { transform: `translate(${to.left + to.width / 2 - r.left}px,${to.top + to.height / 2 - r.top}px) scale(.08)`, opacity: 0 }], { duration: ms, delay: i * step, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }).finished.then(() => s.remove()) }))
}
async function land(box, text, from) { // writing: the words fall into your box, and the line goes over them once
  const before = box.textContent, span = document.createElement('span'); span.className = 'fresh hid'; span.innerHTML = split(text); if (before && !/\s$/.test(before)) box.append(' '); box.append(span); box.scrollTop = 1e6; drawBox(box)
  const css = getComputedStyle(box), all = $$('.w', span), step = Math.min(45, 330 / all.length); if (!from.length) from = [rect(you)]
  if (!calm) await Promise.all(all.map((n, i) => { const r = rect(n), f = from[Math.min(i, from.length - 1)], s = clone(n.textContent, r, { font: css.font, lineHeight: r.height + 'px', letterSpacing: css.letterSpacing })
    return s.animate([{ transform: `translate(${f.left - r.left}px,${f.top - r.top}px) scale(${from.length === all.length ? f.width / r.width : 1})`, color: '#fff' }, { transform: 'none', color: css.color }], { duration: 700, delay: i * step, easing: SLOW, fill: 'both' }).finished.then(() => nap((all.length - 1 - i) * step)).then(() => s) })).then((l) => { span.classList.remove('hid'); l.forEach((s) => s.remove()) })
  span.classList.remove('hid'); span.classList.add('lit'); setTimeout(() => { if (!span.isConnected) return; span.replaceWith(text); box.normalize(); if (document.activeElement === box) end(box) }, 1550)
}
const end = (box) => { const s = getSelection(); s.selectAllChildren(box); s.collapseToEnd() }, drawBox = (box) => box.closest('.field, .compose')?.classList.toggle('full', !!box.textContent)

// ---------- the card: who, where it stands, and the exact words ----------
const onPage = () => !mac() && tab === 'sheet', host = () => onPage() ? page : inn, cantSend = (c) => !mac() && c.app === 'whatsapp'
const undo = (d = 'take') => `<button class="bin undo" data-do="${d}" aria-label="Undo" title="Undo">${ico('undo')}</button>`, bin = `<button class="bin" data-do="away" aria-label="Throw it away" title="Throw it away">${ico('trash')}</button>`
const state = (s) => `<small class="state" aria-live="polite"><i>${s}</i></small>`, where = (c) => c.about ?? (c.app === 'gmail' ? WHO[c.who][3] : NAME[c.app]) // the icon says which app, so this says where exactly
const top_ = (c) => `<header>${face(c.who, c.con ? '' : c.app)}<span><b>${WHO[c.who][0]}</b>${state(c.state || where(c))}</span></header>` // Gmail's icon is only there when Gmail is connected
const row = (icon, text, d) => `<div class="card slim row"><header>${icon}<span><b>${text}</b></span>${undo(d)}</header></div>` // something that's done: what, and Undo
function acts(c) { // what it does, and a bin. Everything else you sign
  if (c.rows) { const n = c.rows.filter((r) => r.on).length; return pills([['send', n ? `Send ${n}` : 'Send', `class="main" ${n ? '' : 'disabled'}`]]) + bin }
  if (c.gone) return pills([['send', 'Delete', 'class="main"'], ['keep', 'Keep it']])
  if (c.over) return pills(c.over) + bin
  return pills([['send', 'Send', 'class="main"']]) + bin
}
function html(c) {
  if (c.rows) return `<div class="card rows-of">${c.rows.map((r, i) => `<label class="one ${r.on ? 'on' : ''}">${face(r.who, r.app)}<span><b>${WHO[r.who][0]}</b><span class="text"><span class="all">${split(r.text)}</span></span></span><input type="checkbox" data-row="${i}" ${r.on ? 'checked' : ''} aria-label="Send to ${WHO[r.who][0]}"></label>`).join('')}<div class="acts">${acts(c)}</div></div>`
  return `<div class="card">${top_(c)}${c.asked ? `<p class="theirs">${c.asked}</p>` : ''}${c.note ? `<p class="note">${c.note}</p>` : ''}<p class="text ${c.text.length > 40 ? 'long' : ''}" ${c.gone ? '' : 'contenteditable="plaintext-only"'} spellcheck="false" aria-label="${c.gone ? 'What will be deleted' : 'What will be sent'}"><span class="all">${split(c.text)}</span></p><div class="acts">${acts(c)}</div></div>`
}
function showCard(c = card) { card = c; reading = null; faces(); if (!c) return drawPage(); if (onPage()) { if (!['words', 'says', 'ask'].includes(mode)) shape(camera ? 'small' : 'line'); drawPage() } else shape('small', 'card', html(c), c.rows ? 400 : 380) }
const cardEl = () => $('.card', host())
function stands(s, el = cardEl()) { const box = el && $('.state', el); if (!box) return; const old = box.lastElementChild, now = box.appendChild(Object.assign(document.createElement('i'), { textContent: s })); if (calm) return old?.remove(); old?.animate([{ opacity: 1 }, { opacity: 0, filter: 'blur(3px)' }], { duration: 200, fill: 'forwards' }).finished.then(() => old.remove()); now.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'none' }], { duration: 260 }) }
const swap = (h) => { const a = $('.acts', cardEl()); if (a) { a.innerHTML = h; fit() } }
function back(on, el = cardEl()) { // Undo takes the bin's place: bottom right, on the line of what it takes back
  if (!el) return; $(':scope > .undo', el)?.remove(); if (!on) return; const was = $('.acts .bin', el)?.getBoundingClientRect()
  if (onPage()) return swap('<span></span>' + undo()); swap(''); el.insertAdjacentHTML('beforeend', undo()); const b = el.lastElementChild
  if (!calm) b.animate([{ opacity: 0, transform: `translateY(${was ? was.top - b.getBoundingClientRect().top : 0}px)` }, { opacity: 1, transform: 'none' }], { duration: 460, easing: SPRING })
}
function faces() { $('#jobs').innerHTML = [...done.map((d) => `<span class="app" data-id="${d.id}">${logo(d.app)}</span>`), ...(onPage() ? [] : later).map((c) => `<span class="wait" data-do="again" data-id="${c.id}" title="${WHO[c.who ?? c.rows[0].who][0]}" style="--f:${WHO[c.who ?? c.rows[0].who][2]}${c.rows ? '' : pic_(c.who)}">${c.rows ? c.rows.length : first_(c.who)}</span>`)].slice(0, 4).join('') }
function drawPage() { // on the web Kakite's own page is the card. Without one: the people whose words wait
  if (mac()) return page.innerHTML = ''; const rest = later.filter((c) => c.who)
  if (card) { page.innerHTML = `<div class="big">${html(card)}</div>` + (rest.length ? `<div class="rest">${rest.map((c) => `<button data-do="again" data-id="${c.id}">${face(c.who, c.app)}<span><b>${WHO[c.who][0]}</b><small>${esc(c.text)}</small></span></button>`).join('')}</div>` : ''); const c = $('.card', page); c.style.minHeight = c.offsetHeight + 'px' } // so nothing jumps when the buttons change
  else page.innerHTML = rest.length ? `<div class="people">${rest.map((c) => `<button data-do="again" data-id="${c.id}">${top_(c)}<p class="text">${esc(c.text)}</p></button>`).join('')}</div>` : `<p class="none">Nothing’s waiting for you.</p>`
}

// ---------- your yes: the line lies under your words and goes away along them. As long as there's a line, they're still yours ----------
const FIVE = 5000
function drain(els, light) { // one real animation, so it can stand still when your hands go up
  const f = light ? [{ backgroundSize: '100% 100%, 100% 100%, 100% 100%', backgroundPosition: '100% 0, 0 0, 100% 0' }, { backgroundSize: '0% 100%, 100% 100%, 0% 100%', backgroundPosition: '100% 0, 0 0, 100% 0' }] : [{ backgroundSize: '100% 3px', backgroundPosition: '100% 100%' }, { backgroundSize: '0% 3px', backgroundPosition: '100% 100%' }]
  return els.map((e) => { if (light) e.classList.add('fresh'); return e.animate(calm ? [{ opacity: 1 }, { opacity: 1 }] : f, { duration: FIVE, easing: 'linear', fill: 'both' }) })
}
function leave(els, light, c) { // resolves true when it's gone, false when you took it back
  const a = drain(els, light); let over; const p = new Promise((ok) => over = ok); let tick
  going = { c, els, light, hold() { a.forEach((x) => x.pause()); you.classList.add('holds') }, on() { a.forEach((x) => x.play()); you.classList.remove('holds') }, stop() { clearInterval(tick); a.forEach((x) => x.cancel()); els.forEach((e) => e.classList.remove('fresh')); you.classList.remove('holds'); going = null; over(false) } }
  if (calm) tick = setInterval(() => stands('Sending in ' + Math.max(1, Math.ceil((FIVE - a[0].currentTime) / 1000))), 500)
  const mineIs = going; Promise.all(a.map((x) => x.finished)).then(() => { clearInterval(tick); if (going === mineIs) { going = null; you.classList.remove('holds'); over(true) } }, () => {}); return p
}
async function pushed(b) { if (!b) return; b.classList.add('down'); await nap(calm ? 0 : 230); b.classList.remove('down') } // your sign presses the button
async function send() {
  const c = card; if (!c || going) return; quiet(); await pushed($('[data-do=send]', cardEl())); if (card !== c) return
  if (cantSend(c)) return copyOpen(c)
  c.note = ''; $('.note', cardEl())?.remove(); c.state = c.gone ? 'Deleting' : 'Sending'; if (c.rows) $$('.one:not(.on)', cardEl()).forEach((n) => n.classList.add('off')); stands(c.state); back(true)
  const here = cardEl(), light = onPage(), els = $$(c.rows ? '.one.on .all' : '.text .all', here); if (!await leave(els, light, c)) return
  if (c.fate === 'unsure') return checking(c)
  if (c.fate === 'no') { c.state = 'Not sent'; c.note = 'Only Daniel can write there.'; c.over = [['copy', 'Copy', 'class="main"']]; return showCard() }
  back(false); await (c.gone ? erased(c, here) : gone(c, here))
}
async function erased(c, here) { // deleting is the same card with another word on it. WhatsApp's own button is pressed
  const m = $('#chat .lit'), blur = [{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'blur(12px)' }]; if (!calm) await Promise.all([m, $('.text', here)].filter(Boolean).map((n) => n.animate(blur, { duration: 380, fill: 'both' }).finished))
  const l = CHATS[c.who], i = l.findLastIndex(([w]) => w === 'out'); l[i] = ['out gone', 'You deleted this message', l[i][2]]; drawChat(); c.state = 'Deleted'; stands(c.state); $$('.text, .acts', here).forEach((n) => n.remove()); fit(); await nap(2200); if (card === c) { card = null; settle() }
}
async function gone(c, here = cardEl()) { // sent: the words go into the person
  c.state = 'Sent, 17:49'; swap('')
  if (c.rows) { const list = $$('.one.on', here); for (const o of list) { const r = rects(o, '.w'), w = $('.who', o); $('.text', o).style.visibility = 'hidden'; await gather(r, rect(w), { ms: 380 }); hop(w); $('input', o).replaceWith(Object.assign(document.createElement('em'), { className: 'state', innerHTML: '<i>Sent</i>' })) } if (c.rows.some((r) => !r.on)) { const left = c.rows.filter((r) => !r.on).map((r) => ({ ...r, on: true })); later.push({ id: c.id, rows: left, state: 'Not sent' }) } await nap(1700); card = null; return settle(), faces() }
  const w = $('.who', here), r = rects($('.text', here), '.w'); $('.text', here).style.visibility = 'hidden'; await gather(r, rect(w)); hop(w); stands(c.state); told(c)
  $$('.text, .theirs, .note, .acts', here).forEach((n) => n.remove()); here.classList.add('sent'); fit()
  const id = saying; await nap(3200); if (card !== c) return; card = null; if (id === saying || onPage()) settle(); drawPage()
}
const hop = (w) => { if (!calm) w.animate([{ transform: 'none' }, { transform: 'scale(1.16)', offset: .35 }, { transform: 'none' }], { duration: 460, easing: SPRING }) }
async function checking(c) { // it left, and no answer came. It never sends twice
  stands('Checking'); back(false); swap(''); const el = $('.all', cardEl()); if (!calm) await el.animate(onPage() ? [{ opacity: 1 }, { opacity: 1 }] : [{ backgroundSize: '0% 3px', backgroundPosition: '0 100%' }, { backgroundSize: '100% 3px', backgroundPosition: '0 100%' }], { duration: 3600, easing: 'linear' }).finished; else await nap(3600)
  if (card !== c) return; c.state = 'Not sure'; c.note = 'I don’t know if it went. Look before you send it again.'; c.over = [['open', 'Open ' + NAME[c.app], 'class="main"']]; showCard()
}
function takeBack(silent) { if (!going) return; const { c } = going; going.stop(); if (c.box) { unring(); if (!silent) settle(); return } c.state = ''; if (!silent) { if (c.rows) return showCard(); stands(where(c)); back(false); swap(acts(c)) } }

// ---------- the words are in a box in front of you: the box is the card ----------
const whoIs = (box) => ({ whatsapp: chat, slack: dm, gmail: mail })[box.dataset.box], goOf = (box) => $('.go', box.closest('.field, .compose')), unring = () => $$('.ring').forEach((n) => n.classList.remove('ring'))
async function sendBox(box) {
  const text = box.textContent.trim(); if (!text || going) return; const app = box.dataset.box, c = { box, who: whoIs(box), app, state: 'Sending', text }; box.innerHTML = `<span class="all">${esc(text)}</span>`; goOf(box).classList.add('ring')
  shape('small', 'card', `<div class="card slim">${top_(c)}<div class="acts"></div>${undo()}</div>`, 300)
  if (!await leave($$('.all', box), true, c)) { box.textContent = box.textContent; return }
  await pushed(goOf(box)); unring(); box.textContent = ''; drawBox(box); told(c); stands('Sent, 17:49'); back(false); const id = saying; await nap(1500); if (id === saying) settle()
}
function told({ who, app, text }) { // it's in that chat now
  if (app === 'whatsapp') { (CHATS[who] ??= []).push(['out', text, '17:49']); if (who === chat) drawChat(); else drawChats() }
  if (app === 'slack') { (DMS[who] ??= []).push(['You', '17:49', text]); if (who === dm) drawSlack() }
  if (app === 'gmail') { if (who === mail) $('.compose').hidden = true; $('#gsent').classList.add('on'); setTimeout(() => $('#gsent').classList.remove('on'), 4000) }
}
async function copyOpen(c) { // a website can't press Send in another website, so it doesn't pretend to
  clip = c.text; card = null; camera = true; front('whatsapp'); openChat(c.who); inBox($('.whatsapp .box')); tell(mine(esc(c.text)) + line(ico('copy') + 'Copied. Press ⌘V, and send it.'), { ms: 9000, w: 264 }); drawPage()
}

// ---------- change it: the words that stay move together, the others blur away ----------
function morph(el, to) {
  const all = $('.all', el), was = $$('.w', all).map((n) => ({ text: n.textContent, r: rect(n) })), css = getComputedStyle(el), key = (s) => s.toLowerCase().replace(/[^\p{L}\d]/gu, ''); all.innerHTML = split(to); el.classList.toggle('long', to.length > 40); fit(); if (calm) return
  const now = $$('.w', all), n = was.length, m = now.length, L = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = key(was[i].text) === key(now[j].textContent) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  for (let i = 0, j = 0; i < n || j < m;) {
    if (i < n && j < m && key(was[i].text) === key(now[j].textContent)) { const r = rect(now[j]), f = was[i].r; now[j].animate([{ transform: `translate(${f.left - r.left}px,${f.top - r.top}px)` }, { transform: 'none' }], { duration: 700, delay: 160, easing: SLOW, fill: 'backwards' }); i++; j++ }
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { const s = clone(was[i].text, was[i].r, { font: css.font, color: css.color, letterSpacing: css.letterSpacing }); s.animate([{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'blur(9px)' }], { duration: 340, fill: 'both' }).finished.then(() => s.remove()); i++ }
    else { now[j].animate([{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'none' }], { duration: 340, delay: 520, fill: 'backwards' }); j++ }
  }
}
async function shorter(box) { // the words you just wrote change where they are
  const was = box.textContent; box.innerHTML = `<span class="all">${split(was)}</span>`; morph(box, SHORT); tell(row(`<span class="who app">${ico('type')}</span>`, 'Shorter', 'longer'), { ms: 6000, w: 270, kind: 'ask' }); longer = [box, was]
}
let longer = null

async function remind(s) { const c = card; swap(line(s)); await nap(2600); if (card === c && !going) swap(acts(c)) }

// ---------- what it's called when there are two of them ----------
function which(from) {
  shape('small', 'ask', `${line('Which Dad?')}<div class="which"><button data-do="who" data-id="dad" class="likely">${face('dad')}<b>Dad</b><small>Today, 17:12</small></button><button data-do="who" data-id="work">${face('work')}<b>Dad, work</b><small>In May</small></button></div>`, 340); if (onPage()) drawPage()
}
async function meet(k, el) { return bring(make('dad', { who: k }), [rect(el)])
 }

// ---------- not connected, or it never can be: the app comes up on your screen, with your words in its box. It stays open ----------
function place(c) { // any app, on the right person. Gives back its box
  if (c.app === 'whatsapp') { front('whatsapp'); openChat(c.who) } else if (c.app === 'gmail') { write(c.who, c.sub); front('gmail') } else { dm = c.who; drawSlack(); front('slack') }
  const w = $(`[data-app=${c.app}]`), box = $('.box', w); if (!calm) w.animate([{ opacity: 0, transform: 'scale(.975)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' }); inBox(box); return box
}
async function bring(c, from) { shape('small'); const box = place(c); box.textContent = ''; drawBox(box); await nap(calm ? 0 : 300); await land(box, c.text, from) }

// ---------- your email: only when you ask for it. It never shows a new one by itself ----------
let reading = null
async function checkMail() {
  shape('small', 'card', `<div class="card mails"><header><span class="who app">${logo('gmail')}</span><span><b>Gmail</b>${state('Looking')}</span></header><div class="list"></div></div>`, 380); const id = saying; await nap(1300); if (id !== saying) return // 1.2 to 1.4 seconds on the test account
  stands(`${MAIL.length} from people`); $('.list', inn).innerHTML = MAIL.map((m, i) => `<button data-do="read" data-id="${i}">${face(m.who)}<span><b>${WHO[m.who][0]}</b><small>${m.about}</small></span><time>${m.at}</time></button>`).join(''); fit()
}
const answerTo = (m) => { shape('small', 'card', `<div class="card">${top_({ who: m.who, app: 'gmail', about: m.about })}<p class="theirs">${m.says}</p><div class="acts"><p class="final">Sign your answer</p></div></div>`, 380); reading = m }

// ---------- one sentence, from hands up to hands down ----------
async function sign(key, o = {}) {
  if (signing) return; const s = { ...(SAY[key] ?? ALSO[key]), ...o }, id = ++run, t = clock(), hold = going; signing = true; buttons(); clearTimeout(idle); hold?.hold() // your hands are up: the line stands still
  try {
    if (s.at && !hold && !reading) { s.at(); await t(450) } if (!camera) { open(); await t(1000) } if (!s.films[0][0]) say('There’s no film of this sentence yet, so the words come by themselves.')
    const on = (card || going || reading) && !(!floats() && onPage()) ? cardEl() : null, big = !on && size === 'big'; let all
    if (on) { const a = $('.acts', on); a.classList.add('listens'); a.insertAdjacentHTML('beforeend', `<p class="heard said-by-you"><span class="all"></span></p>`); all = $('.heard .all', a); fit() } else { pic.className = 'pic'; shape(big ? 'big' : 'small', 'words', mine(''), big ? 300 : 400); all = $$('.all', inn).at(-1) }
    for (const [film, text] of s.films) {
      const list = text.split(' '), secs = film ? cam.film(film).duration || 1.6 : .6 + list.length * .22, over = film ? cam.play(film) : nap(secs * 1000)
      for (const w of list) { await t(secs * 820 / list.length); all.append(all.childNodes.length ? ' ' : ''); const e = all.appendChild(Object.assign(document.createElement('i'), { textContent: w })); if (!on) fit(); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('on'))); if (calm) e.classList.add('on') }
      await over; if (id !== run) return
    }
    await t(200); if (big) { const h = inn.innerHTML; shape('small', 'words', h, 400); $$('.all i', inn).forEach((e) => e.classList.add('on')) }
    const n = s.films[0][1].split(' ').length, secs = s.cmd === 'send' ? .4 : .62 + n * .05; you.style.setProperty('--reads', secs + 's'); page.style.setProperty('--reads', secs + 's'); await t(30); you.classList.add('reads'); await t(secs * 1000 + 80); you.classList.remove('reads')
    signing = false; const from = rects(); $('.heard', cardEl() ?? inn)?.remove(); $('.acts', cardEl() ?? inn)?.classList.remove('listens'); if (on) fit(); await outcome(s, t, hold, from)
  } finally { if (id === run) { signing = false; buttons(); quiet() } }
}
async function outcome(s, t, hold, from) {
  const text = s.films.map((f) => f[1]).join(' '), box = at, m = reading; reading = null
  if (hold && going) { going.on(); if (s.cmd) return } // it wasn't "stop", so it goes on
  if (s.cmd === 'send') { if (s.other) { pic.className = 'pic two'; shape('big', 'says', line('Only you can send it.'), 270); return setTimeout(settle, 3200) } if (card) { if (onPage()) shape('small'); return send() } if (box?.textContent.trim() && !floats()) { shape('small'); return sendBox(box) } return tell(line('Send what?'), { ms: 2400, w: 180 }) }
  if (s.cmd === 'shorter') { if (card) return remind('It can’t get shorter.'); if (box?.textContent.trim() === LETTER) { shape('small'); return shorter(box) } return tell(line(box?.textContent.trim() ? 'It can’t get shorter.' : 'Make what shorter?'), { ms: 2400, w: 220 }) }
  if (s.cmd === 'fine' && card) return remind('Sign “send”, and it goes.') // "yes, that's fine" isn't "send"
  if (s.cmd === 'fine' && m) return showCard(make(m.who, { app: 'gmail', about: m.about, asked: m.says, text }))
  if (s.cmd === 'mail') { if (card) DO.later(); return checkMail() }
  if (s.cmd === 'gone') { const last = CHATS[chat].findLast(([w]) => w === 'out'); if (!last) return tell(line('You wrote nothing here.'), { ms: 2400, w: 240 }); $$('#chat .out').at(-1).classList.add('lit'); return showCard({ who: chat, app: 'whatsapp', id: 'gone', gone: 1, about: 'Delete it for everyone', state: '', text: last[1] }) }
  if (s.rows) return showCard({ id: 'three', state: '', rows: s.rows.map((k) => ({ who: k, app: k === 'maya' ? 'slack' : 'gmail', text: 'I need one more day.', on: true })) })
  if (s.safe && m) { side = dinner(); return showCard(make(m.who, { app: 'gmail', about: m.about, asked: m.says, text: s.safe })) } // Daniel's email is open, so it answers that. The dinner is done and lies behind the card
  if (s.safe) { // two things in one sentence. The words go into his chat, and the dinner is done: two things, so never one card
    tell(row(`<span class="who app">${logo('calendar')}</span>`, 'Dinner, Saturday 19:00', 'undid'), { ms: 7000, w: 330, kind: 'ask' }); gather(from.slice(4), rect($('.who', inn)), { gap: 18 }); return land(box, s.safe, from.slice(0, 4))
  }
  if (s.to) {
    if (card) { later.push(card); card = null }
    if (s.two) return which(from)
    const c = make(s.to, s.card); if (c.app === 'whatsapp' || c.open) return bring(c, from)
    if (c.con) c.over = [['connect', logo('gmail') + 'Connect Gmail', 'class="main"']]
    showCard(c); const w = $('.who', cardEl()); gather(from, rect(w), { gap: 18 }); setTimeout(() => hop(w), 420); return
  }
  if (hold) { while (going) await t(200); await t(1500) }
  if (card && !onPage()) { DO.later(); await t(700) }
  if (floats()) { clip = text; return tell(mine(esc(text)) + line(ico('copy') + 'Copied. Press ⌘V.'), { ms: 5200, w: 264 }) }
  if (onPage()) { clip = text; if (card) later.push(card); card = null; shape('small'); page.innerHTML = `<div class="big"><div class="card"><p class="text"><span class="all">${split(text)}</span></p><div class="acts"><p class="final">${ico('copy')}Copied. Press ⌘V anywhere.</p></div></div></div>`; return }
  if (!box) { clip = text; return tell(mine(esc(text)) + line(ico('copy') + 'Copied'), { ms: 5200, w: 300 }) }
  const down = land(box, text, from); shape('small'); await down
}

// ---------- what the buttons do ----------
const DO = {
  close, send, take: () => takeBack(), keep() { $('#chat .lit')?.classList.remove('lit'); card = null; settle() }, read: (b) => answerTo(MAIL[b.dataset.id]), longer() { const [b, was] = longer; b.innerHTML = `<span class="all">${split(b.textContent)}</span>`; morph(b, was); settle() },
  async connect() { const c = card; say('In the real app Google’s own page comes now. You sign in there and allow it. That’s step 6.'); stands('Waiting for Google'); swap(''); await nap(2800); if (card !== c) return; Object.assign(c, { con: 0, over: null, about: undefined }); showCard(c); if (!calm) $('.who img', cardEl()).animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 460, easing: SPRING }); say('Now Gmail is connected: its icon is there, it found his address, and there’s Send.') },
  later() { const c = card; if (!c) return; const f = cardEl() && $('.who', cardEl()) && rect($('.who', cardEl())); card = null; if (c.gone) { $('#chat .lit')?.classList.remove('lit'); return settle() } later.push(c); shape('small'); faces(); drawPage(); const w = onPage() ? $(`[data-id="${c.id}"] .who`, page) : $(`#jobs [data-id="${c.id}"]`); if (w && f && !calm) { const r = rect(w); w.animate([{ transform: `translate(${f.left - r.left + (f.width - r.width) / 2}px,${f.top - r.top + (f.height - r.height) / 2}px) scale(${f.width / r.width})` }, { transform: 'none' }], { duration: 700, easing: SLOW }) } },
  again(b) { const c = later.find((x) => x.id === b.dataset.id); if (!c) return; const f = $('.who', b) ? rect($('.who', b)) : rect(b); later = later.filter((x) => x !== c); if (card) later.push(card); camera = true; if (!cam.now) cam.rest(); showCard(c); const w = $('.who', cardEl()), r = rect(w); if (!calm) w.animate([{ transform: `translate(${f.left - r.left + (f.width - r.width) / 2}px,${f.top - r.top + (f.height - r.height) / 2}px) scale(${f.width / r.width})` }, { transform: 'none' }], { duration: 700, easing: SLOW }) },
  who: (b) => meet(b.dataset.id, b), copy() { clip = card.text; card = null; tell(line(ico('copy') + 'Copied'), { ms: 2000, w: 160 }); drawPage() }, drop() { card = null; settle(); drawPage() },
  async away() { const c = card, el = $('.text', cardEl()); if (!calm) await el.animate([{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'blur(12px)' }], { duration: 380, fill: 'both' }).finished; card = null; gonec = c; tell(row(`<span class="who app">${ico('trash')}</span>`, 'Thrown away', 'unaway'), { ms: 5000, w: 270, kind: 'ask' }); drawPage() }, unaway() { card = gonec; settle(); showCard() },

  undid() { if (side && card) { side = { ...side, text: 'Undone.', over: 1 }; pile(); return setTimeout(() => { side = null; pile() }, 1600) } tell(line('Undone.'), { ms: 1600, w: 150 }) }, rest() { every = true; pile() },

  open() { const c = card; if (!c) return; const a = $(`[data-app=${c.app}]`) ? c.app : 'gmail'; if (a === 'whatsapp') openChat(c.who); front(a); if (c.state === 'Not sure') return say(`In the real app ${NAME[c.app]} opens at what you sent, so you can look if it’s there.`); say(`In the real app ${NAME[c.app]} opens right at this one.`) },
  go() { const g = going ?? elsewhere; elsewhere = null; openChat(g.c.who); front('whatsapp'); const box = $('.whatsapp .box'); sendBox(box) },
}
let gonec = null, elsewhere = null
const say = (s) => { hint.textContent = s; hint.style.color = '#fff' }
const escape = () => { if (going) return takeBack(); if (card && !signing) return DO.later(); if (signing) { run++; signing = false; buttons(); cam.rest(); quiet(); settle(); tell(line('Stopped.'), { ms: 1500, w: 140 }) } }

const act = (e) => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return false; e.stopPropagation(); DO[b.dataset.do](b); return true }
you.onpointerenter = () => { clearTimeout(wait); wait = setTimeout(() => {  }, 200) }
you.onpointerleave = () => { clearTimeout(wait); wait = setTimeout(() => { $('.card', inn)?.classList.remove('open'); fit() }, 400) }
you.onclick = (e) => { if (act(e)) return; if (asleep) return open(); if (e.target.closest('.card:not(.sent), input, .which') || signing || going || floats()) return; if (e.target.closest('.sent')) return DO.open(); if (!camera) return open(); if (size === 'big') { settle() } else if (!card) { shape('big') } quiet() }
page.onclick = act
for (const el of [inn, page]) {
  el.addEventListener('change', (e) => { if (!e.target.matches('[data-row]')) return; const r = card.rows[e.target.dataset.row]; r.on = e.target.checked; e.target.closest('.one').classList.toggle('on', r.on); swap(acts(card)) })
  el.addEventListener('input', (e) => { if (!card || !e.target.closest('.text')) return; card.text = $('.text', cardEl()).innerText.trim(); fit(); if (going) { takeBack(); remind('You changed it.') } })
}
for (const el of [you, page, $('.try')]) el.addEventListener('mousedown', (e) => { if (!e.target.closest('input, select, label, [contenteditable]')) e.preventDefault() })
heap.onclick = act
$('.pip').onpointerdown = (e) => { if (e.target.closest('[data-do]')) return; e.currentTarget.setPointerCapture(e.pointerId); const { right, top } = getComputedStyle(you), x = e.clientX / Z + parseFloat(right), y = e.clientY / Z - parseFloat(top); e.currentTarget.onpointermove = (m) => { you.style.right = Math.max(8, Math.min(stage.clientWidth - 320, x - m.clientX / Z)) + 'px'; you.style.top = Math.max(8, Math.min(stage.clientHeight - 90, m.clientY / Z - y)) + 'px' }; e.currentTarget.onpointerup = (u) => u.currentTarget.onpointermove = null }
$('.pip').onclick = (e) => { if (!e.target.closest('[data-do]')) e.stopPropagation() }

// ---------- your apps ----------
const FIRST = { mom: [['in', 'Did you eat today?', '13:02'], ['out', 'Yes, rice and eggs', '13:05'], ['in', 'Dinner is ready. When will you be home?', '17:48']], dad: [['out', 'Got home fine!', 'Mon'], ['in', 'Good. Are you coming by tonight?', '17:12']], work: [['in', 'I’m at the office until 6.', 'May']], tola: [['in', 'See you Sunday!', '16:20']], daniel: [['in', 'Dinner on Saturday at 7? My brother is cooking', '10:31']], family: [['in', 'Aunty Bisi: photo', 'Mon']] }
const DM = { daniel: [['Daniel', '17:31', 'The first page looks great.'], ['Daniel', '17:44', 'When can you finish the design?']], maya: [['Maya', '11:37', 'Lunch on Friday? Does one o’clock work?']], sam: [['You', 'Mon', 'The new icons are in']], launch: [['Daniel', '09:12', 'We go live on Monday.']] }
let CHATS = {}, chat = 'mom', drafts = {}, z = 5, DMS = {}, dm = 'daniel', mail = 'sam'
const round = (k) => `<b class="face" style="--f:${WHO[k][2]}${pic_(k)}">${first_(k)}</b>`
function drawSlack() {
  $('.slack aside').innerHTML = '<h3>Direct messages</h3>' + ['daniel', 'sam', 'maya'].map((k) => { const l = DMS[k].at(-1); return `<p class="${k === dm ? 'now' : ''}" data-dm="${k}">${round(k)}<span><b>${WHO[k][0]}</b><small>${l[0] === 'You' ? 'You: ' : ''}${esc(l[2])}</small></span></p>` }).join('')
  $('.slack section > header').innerHTML = `${round(dm)}<b>${WHO[dm][0]}</b>${ico('headphones')}`
  $('.slack .said').innerHTML = DMS[dm].map(([w, h, s]) => `<p class="msg">${w === 'You' ? '<b class="face" style="--f:#7a5c12">Y</b>' : round(w.toLowerCase())}<span><b>${w}</b><time>${h}</time><br>${esc(s)}</span></p>`).join('')
  const b = $('.slack .box'); b.dataset.empty = 'Message ' + WHO[dm][0]; b.setAttribute('aria-label', b.dataset.empty)
}
function write(k, sub) { mail = k; const c = $('.compose'), [to, about] = $$('p', c); c.hidden = false; c.classList.toggle('no-sub', !sub); $('header', c).firstChild.textContent = sub || 'New Message'; to.textContent = WHO[k][0]; about.textContent = sub || 'Subject'; $('.box', c).setAttribute('aria-label', 'Your email to ' + WHO[k][0]) }
const drawChats = () => $('#chats').innerHTML = ['mom', 'dad', 'tola', 'daniel', 'family'].map((k) => { const l = CHATS[k].at(-1); return `<p class="${k === chat ? 'now' : ''}" data-chat="${k}"><b class="face" style="--f:${WHO[k][2]}${pic_(k)}">${first_(k)}</b><span><b>${WHO[k][0]}</b><small>${esc(l[1])}</small></span><time>${l[2]}</time></p>` }).join('')
function drawChat() { drawChats(); $('#chatwho').innerHTML = `<b class="face" style="--f:${WHO[chat][2]}${pic_(chat)}">${first_(chat)}</b><span><b>${WHO[chat][0]}</b><small>online</small></span>${ico('video')}${ico('phone')}${ico('search')}`; $('#chat').innerHTML = '<p class="day">Today</p>' + CHATS[chat].map(([w, s, h]) => `<p class="${w}">${esc(s)}<time>${h}${w === 'out' ? ico('check-check') : ''}</time></p>`).join('') }
function openChat(k) { const box = $('.whatsapp .box'); if (k !== chat) { if (going?.c.box === box) { const g = going; box.textContent = g.c.text; going.stop(); unring(); elsewhere = g; tell(line(`This is for ${WHO[chat][0]}.`) + pills([['go', 'Go back', 'class="main"']], 'mid'), { ms: 9000, w: 240, kind: 'ask' }) } drafts[chat] = box.textContent; chat = k; box.textContent = drafts[k] ?? ''; drawBox(box) } drawChat(); box.setAttribute('aria-label', 'Message ' + WHO[k][0]) }
function front(app, focus = true) {
  const w = $(`[data-app=${app}]`); $$('.win, .sheet').forEach((x) => x.classList.toggle('front', x === w)); if (w) { w.hidden = false; w.style.setProperty('--z', ++z % 900) } $('#menuname').textContent = ({ gmail: 'Chrome' })[app] ?? NAME[app] ?? 'Finder'
  if (!mac()) { const c = card; tab = app; $$('.tab').forEach((b) => b.classList.toggle('now', b.dataset.tab === app)); $('#address').textContent = { sheet: 'getkakite.xyz', whatsapp: 'web.whatsapp.com', gmail: 'mail.google.com', slack: 'app.slack.com' }[app]; if (going && !going.c.box) takeBack(true); if (c) { card = c; c.state = '' } settle(); drawPage() }
  const box = w && $('.box', w); if (box && focus) { inBox(box) } else if (!w || !box) { document.activeElement?.blur(); inBox(null) }
}
function inBox(box) {
  if (box === at) return; at = box; $$('.box.at').forEach((b) => b.classList.remove('at')); box?.classList.add('at')
  if (box?.dataset.box === 'password') { if (!camera) return; away = true; run++; signing = false; buttons(); cam.stop(); camera = false; clearTimeout(idle); return shape('line', 'says', line('The password is yours.'), 220) } if (away) { away = false; camera = true; cam.rest(); settle(); quiet() }
}
document.addEventListener('focusin', (e) => { const b = e.target.closest?.('.box'); if (b) { const w = b.closest('[data-app]'); if (!w.classList.contains('front')) front(w.dataset.app); inBox(b) } })
document.addEventListener('input', (e) => { const b = e.target.closest?.('.box'); if (!b) return; drawBox(b); if (going?.c.box === b) { const t = b.textContent; going.stop(); unring(); b.textContent = t; end(b); tell(line('You changed it.') + pills([['resend', 'Send', 'class="main"']], 'mid'), { ms: 9000, w: 270, kind: 'ask' }) } })
DO.resend = () => at && sendBox(at)
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#you, #page, #pile')) return; if (size === 'big' && !signing) { settle(); quiet() } if (!going && !signing) { if (card) DO.later(); else if (reading || $('.mails', inn)) { reading = null; settle() } }
  const ch = e.target.closest('[data-chat]'), f = e.target.closest('[data-front]'), w = e.target.closest('.win, .sheet'); if (f) { e.preventDefault(); return front(f.dataset.front) } if (e.target.closest('.browser')) return
  if (e.target.closest('.go')) { e.preventDefault(); const b = $('.box', w); front(w.dataset.app); if (b.textContent.trim() && !going) { const t = b.textContent.trim(); b.textContent = ''; drawBox(b); told({ who: whoIs(b), app: b.dataset.box, text: t }) } return }
  if (!w) return front('finder'); if (ch) { e.preventDefault(); front('whatsapp'); openChat(ch.dataset.chat); return } const d = e.target.closest('[data-dm]'); if (d) { e.preventDefault(); front('slack'); if (!going) { dm = d.dataset.dm; const b = $('.slack .box'); b.textContent = ''; drawBox(b); drawSlack() } return } if (!e.target.closest('.box')) { e.preventDefault(); front(w.dataset.app) } else if (!w.classList.contains('front')) front(w.dataset.app)
})
stage.addEventListener('mousedown', (e) => { if (!e.target.closest('.box, input, label, .text')) e.preventDefault() })
$$('.tab').forEach((b) => b.onclick = () => front(b.dataset.tab))
document.addEventListener('keydown', (e) => {
  if (e.altKey && e.code === 'Space') { e.preventDefault(); return key() } if (e.key === 'Escape') { e.preventDefault(); escape() } if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && card) { e.preventDefault(); send() }
  if ((e.metaKey || e.ctrlKey) && e.key === 'v' && clip && at) { e.preventDefault(); paste() }
  if (e.key === 'Enter' && at?.dataset.send !== undefined && at.dataset.box !== 'gmail' && e.target === at && !e.shiftKey) { e.preventDefault(); const t = at.textContent.trim(); if (t && !going) { at.textContent = ''; drawBox(at); told({ who: whoIs(at), app: at.dataset.box, text: t }) } }
})
const key = () => floats() ? say('On the web the key works in Kakite’s own tab.') : camera ? close() : open()
function paste() { if (!at || !clip) return; at.append((at.textContent && !/\s$/.test(at.textContent) ? ' ' : '') + clip); at.normalize(); drawBox(at); end(at) }

// ---------- it shows you, by itself ----------
let story = 0
const tale = () => { const id = ++story; return (ms) => new Promise((ok) => setTimeout(() => id === story && ok(), ms)) }
async function click(app, S) { const n = $(`.${app} .box`) ?? stage, r = rect(n), o = rect(stage), c = clone('', { left: r.left + 46, top: r.top + 8, height: 0 }, { width: '26px', height: '26px', borderRadius: '50%', border: '3px solid #fff', boxShadow: '0 0 0 2px #0008' }); c.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .5 }, { transform: 'scale(.7)', opacity: 0 }], { duration: 520 }).finished.then(() => c.remove()); await S(300); front(app); await S(350) }
const press = async (S, ...k) => { const p = $('#press'); p.innerHTML = k.map((x) => `<kbd>${x}</kbd>`).join(''); p.className = 'on'; await S(420); p.className = 'on down'; await S(150); setTimeout(() => p.className = '', 500) }
const fresh = () => { going?.stop(); side = null; unring(); card = null; later = mac() ? [] : [make('sam'), make('maya')]; done = []; elsewhere = null; close(); clip = ''; away = false; drafts = {}; chat = 'mom'; CHATS = structuredClone(FIRST); $$('.box').forEach((b) => { b.textContent = ''; drawBox(b) }); DMS = structuredClone(DM); dm = 'daniel'; drawSlack(); write('sam', 'Moving my table'); reading = null; $('.signin').hidden = true; for (const [i, a] of ['notes', 'gmail', 'slack', 'whatsapp'].entries()) $('.' + a).style.setProperty('--z', i + 1); z = 5; at = null; drawChat(); faces(); tab = 'sheet'; front(mac() ? 'whatsapp' : 'sheet'); drawPage() }
const until = async (S, f) => { while (!f()) await S(120) }
async function show() {
  const S = tale(); fresh(); say('Watch. Or press anything, and it’s yours.'); await S(1300)
  if (mac()) {
    say('You sign to Mom, and it’s in the box.'); await press(S, '⌥', 'Space'); key(); await S(1200); await sign('home'); await S(1900)
    say('You sign “send”. As long as there’s a line, you can take it back.'); await sign('send'); await until(S, () => !going && !card); await S(1900); await click('slack', S)
    say('Now you’re in Slack, and it’s for Dad. WhatsApp comes up, with your words in his chat.'); await sign('dad'); await S(1800); say('Nothing’s sent before you sign “send”. WhatsApp stays open.'); await sign('send'); await until(S, () => !going); await S(2200)
    say('Daniel’s chat. Two things in one sentence: the words wait, the dinner is done.'); await sign('both'); await S(3000); await click('slack', S)
    say('Your email comes only when you ask.'); await sign('mail'); await S(3400); say('You press Maya.'); DO.read($('[data-id="1"]', inn)); await S(1900); say('And you sign your answer.'); await sign('fine'); await S(2200); await sign('send'); await until(S, () => !card); await S(600); say('Now you: press a sentence, or a button.')
  } else {
    say('Two people wait for your yes.'); await S(1200); say('You press Sam.'); DO.again($('[data-do=again]', page)); await S(1900); await sign('shorter'); await S(2600); say('You sign “send”. As long as it’s marked, you can take it back.'); await sign('send'); await until(S, () => !card); await S(900); say('Now you: press a sentence, or a button.')
  }
}
const ready = async (app, S, c) => { fresh(); if (mac() || app === 'sheet') front(mac() ? app === 'sheet' ? 'notes' : app : 'sheet'); await S(300); camera = true; cam.rest(); shape('small'); await S(500); if (c) { later = later.filter((x) => x.who !== c.who); showCard(c) } await S(900) }
const byMail = (o) => ({ card: { app: 'gmail', ...o } }) // you always write to your dad by email here
const IF = {
  conn: ['Dad only has email, and Gmail is connected', async (S) => { await ready('slack', S); await sign('dad', byMail()); say('Nothing opens. Gmail’s icon says it goes through Gmail, and under his name is his address.') }],
  open: ['Gmail isn’t connected', async (S) => { await ready('slack', S); await sign('dad', byMail({ open: 1, sub: 'Late today' })); say('Gmail came up in your browser with a new email. Sign “send”, and its own button is pressed.') }],
  con: ['Not connected, and nobody’s signed in', async (S) => { await ready('slack', S); await sign('dad', byMail({ con: 1, about: 'I can’t send email yet' })); say('No Gmail icon, because nothing’s connected. You see only what you signed.') }],
  two: ['There are two Dads', async (S) => { await ready('slack', S); await sign('dad', { two: 1 }) }],
  things: ['Two things in one sentence', async (S) => { await ready('slack', S); await sign('mail'); await S(1500); DO.read($('[data-id="2"]', inn)); await S(1500); await sign('both'); await S(1700); say('The answer waits. The dinner is done, and lies behind it. Go over it with your mouse.'); open_(true); await S(3600); open_(false) }],
  pile: ['Five things wait', async (S) => { await ready('slack', S); later = [make('tola', { app: 'gmail', text: 'Good morning, how are you?' }), make('sam', { app: 'slack', text: 'Thank you for your help.' }), make('daniel', { app: 'gmail', text: 'Can we meet on Friday?' })]; faces(); fit(); say('This morning you signed three things and sent none yet. They’re up there.'); await S(2200); await sign('dad', byMail()); await S(1500); await sign('launch'); await S(1500); say('The others lie behind it. Go over them with your mouse, and they spread.'); open_(true); await S(4200); open_(false) }],
  back: ['You press Undo', async (S) => { await ready('slack', S); await sign('dad', byMail()); await S(1200); await sign('send'); await S(200); say('Press Undo, or Escape.') }],
  lift: ['You lift your hands again', async (S) => { await ready('slack', S); await sign('dad', byMail()); await S(1000); sign('send'); await until(S, () => going); await S(1500); say('Your hands go up. The line stands still.'); await sign('fine'); say('It wasn’t “stop”, so it goes on.') }],
  nod: ['You sign “yes, that’s fine”', async (S) => { await ready('slack', S); await sign('dad', byMail()); await S(1200); await sign('fine') }],
  shorter: ['You want it shorter', async (S) => { await ready('gmail', S); say('You’re writing to Sam.'); await sign('letter'); await S(2000); await sign('shorter') }],
  many: ['Three people at once', async (S) => { await ready('slack', S); await sign('three'); say('Take a tick away, or press Send 3.') }],
  gone: ['You want a message gone', async (S) => { await ready('whatsapp', S); await sign('gone'); say('It’s lit up in the chat, and it asks, because this can’t be undone later.') }],
  unsure: ['No answer comes', async (S) => { await ready('slack', S); await sign('dad', byMail({ fate: 'unsure' })); await S(1000); await sign('send') }],
  no: ['The app says no', async (S) => { await ready('notes', S); await sign('launch', { card: { fate: 'no' } }); await S(1000); await sign('send') }],
  old: ['You left it yesterday', async (S) => { await ready('slack', S); later = [make('dad', { app: 'gmail', note: 'You wrote this yesterday.' })]; faces(); fit(); say('Yesterday you signed something to Dad and went on. He’s still up there.'); await S(2400); DO.again($('#jobs .wait')) }],
  changed: ['You change it after your yes', async (S) => { await ready('whatsapp', S); await sign('home'); await S(1700); sign('send'); await until(S, () => going); await S(1900); const b = $('.whatsapp .box'); b.textContent += ' Do you'; b.dispatchEvent(new Event('input', { bubbles: true })) }],
  chat: ['You open another chat', async (S) => { await ready('whatsapp', S); await sign('home'); await S(1700); sign('send'); await until(S, () => going); await S(1700); openChat('tola') }],
  pass: ['A password', async (S) => { await ready('slack', S); $('.signin').hidden = false; front('signin'); say('Click into Slack, and it looks again.') }],
  other: ['Somebody else signs “send”', async (S) => { await ready('slack', S); await sign('dad', byMail()); await S(1000); await sign('send', { other: 1 }) }],
  away: ['You throw it away', async (S) => { await ready('slack', S); await sign('dad', byMail()); await S(1300); DO.away() }],
}

// ---------- the strip ----------
const set = { on: 'mac', light: 'light' }
function buttons() { $$('#hands button').forEach((b) => b.disabled = signing) }
$('#hands').innerHTML = Object.entries(SAY).map(([k, s]) => `<button data-say="${k}">${s.say}</button>`).join('')
$('#hands').onclick = (e) => { const b = e.target.closest('[data-say]'); if (b) { story++; sign(b.dataset.say) } }
function pick(k, v) { set[k] = v; root.dataset[k] = v; $$(`[data-pick=${k}] button`).forEach((b) => b.classList.toggle('on', b.value === v)); $('#whatif').innerHTML = '<option value="">nothing goes wrong</option>' + Object.entries(IF).map(([n, x]) => `<option value="${n}">${x[0]}</option>`).join('') }
const hash = (n = '') => 0 && history.replaceState(null, '', '#' + [set.on, n, set.light].join('.'))
function what(n) { const S = tale(); hash(n); $('#whatif').value = n; say(''); IF[n].at(-1)(S) }
$$('.seg button').forEach((b) => b.onclick = () => { const k = b.parentElement.dataset.pick, n = $('#whatif').value; pick(k, b.value); hash(n); $('#whatif').value = n; if (k === 'on') { story++; tab = 'sheet'; fresh(); IF[n] && IF[n][1] !== (mac() ? 2 : 1) ? what(n) : show() } })
$('#whatif').onchange = (e) => { if (e.target.value) what(e.target.value); else { story++; hash(); fresh() }; e.target.blur() }
$('#show').onclick = () => { hash(); $('#whatif').value = ''; show() }; $('#again').onclick = () => { story++; hash(); $('#whatif').value = ''; fresh(); say('Press a sentence.') }
$$('[data-press]').forEach((b) => b.onclick = () => { story++; ({ key, esc: escape, paste })[b.dataset.press]() })
stage.addEventListener('pointerdown', () => story++, true)
addEventListener('resize', () => { room(); fit() })

room()
const [on, now, light] = location.hash.slice(1).split('.')
pick('on', 'mac'); pick('light', light === 'dark' ? 'dark' : 'light')
for (const id of ['d3', 's1', 'e7', 'u9', 'a2']) cam.film(id)
document.fonts.ready.then(() => { fresh(); parent.frameready?.(window) })
