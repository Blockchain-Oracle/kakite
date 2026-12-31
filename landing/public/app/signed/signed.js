// The other direction, to press: somebody signs it to you. Nothing here is the real app: films stand in for the signer and for you, and no sound is really heard.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
const root = document.documentElement, stage = $('#stage'), you = $('#you'), inn = $('#in'), pic = $('#pic'), hint = $('#hint'), stand = $('#stand'), base = $('#base'), system = $('#system')
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, src = (p) => window.FILES?.[p] ?? p, nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), mac = () => root.dataset.on === 'mac'
let Z = 1
function room() { const w = innerWidth, h = innerHeight, small = w < 1000; if (document.documentElement.dataset.view === 'phone') { Z = Math.min(1.3, w / 390); Object.assign(stage.style, { inset: 'auto', left: 0, top: 0, width: w / Z + 'px', height: h / Z + 'px', transform: `scale(${Z})`, transformOrigin: '0 0' }); return } Z = small ? w / 1000 : 1; Object.assign(stage.style, small ? { inset: 'auto', left: 0, top: Math.max(0, (h - 660 * Z) / 2) + 'px', width: '1000px', height: Math.min(660, h / Z) + 'px', transform: `scale(${Z})`, transformOrigin: '0 0' } : { inset: '', left: '', top: '', width: '', height: '', transform: '' }) }
const rect = (n) => { const r = n.getBoundingClientRect(), o = stage.getBoundingClientRect(); return { left: (r.left - o.left) / Z, right: (r.right - o.left) / Z, top: (r.top - o.top) / Z, bottom: (r.bottom - o.top) / Z, width: r.width / Z, height: r.height / Z } }
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

function spring(k, c, secs) { const w = Math.sqrt(k), z = c / (2 * w), d = w * Math.sqrt(1 - z * z), n = 36; return `linear(${Array.from({ length: n + 1 }, (_, i) => { const t = i / n * secs; return i === n ? 1 : (1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t))).toFixed(4) }).join(',')})` }
root.style.setProperty('--spring', spring(400, 30, .46)); root.style.setProperty('--slow', spring(170, 21, .7)); root.style.setProperty('--st', '.46s')

// ---------- the words, and the films there are ----------
const LETTER = [['Hello,'], ['Once a year we look at what every garage costs us.', ['The new rent is $14.50 more.', 'new'], 'From 1 April you pay $76.50 a month, and until then it stays $62.00.'], ['In January we paint the gates.', 'On 14 and 15 January nobody can drive in or out, so please park somewhere else on those two days.', 'The side door stays open the whole time.', 'From February there’s light in the yard all night, and every garage gets a second key.'], [['You have to answer before Friday.', 'before'], ['Call Maya if you have a question.', 'ask']], ['Harbor Garages']]
$$('.letter').forEach((l) => l.innerHTML = LETTER.map((p) => `<p>${p.map((s) => Array.isArray(s) ? `<q class="s" data-film="${s[1]}">${s[0]}</q>` : `<q class="s">${s}</q>`).join(' ')}</p>`).join(''))
$$('.letter q').forEach((q) => q.style.quotes = 'none')
const MEDIA = { mom: { name: 'Mom’s message', app: 'whatsapp', secs: 3.2, says: [[.1, 'late', 'Sorry, I am late. Please start without me.']] }, daniel: { name: 'Daniel’s video', app: 'slack', secs: 12.6, says: [[.5, 'screen', 'Can you see my screen?'], [4.4, 'big1', 'Make the letters bigger.'], [8.2, 'thanks1', 'Thank you very much.']] } }
MEDIA.tab = { ...MEDIA.daniel, name: 'this tab' }
$$('.clip').forEach((c) => c.innerHTML = `<div class="site"><b>Sunday market</b><i></i><i></i></div><b class="face" style="--f:#0b7a75">D</b><time>0:12</time><button class="playit" aria-label="Play Daniel’s video"><i class="tri"></i></button><span class="bar"></span>`)
$('.bars').innerHTML = [3, 5, 9, 6, 4, 8, 10, 7, 5, 3, 2, 4, 7, 9, 8, 5, 6, 10, 8, 4, 3, 5, 8, 6, 9, 7, 4, 2, 3, 6, 5, 7, 4, 3].map((h, i) => `<i style="--h:${h / 10};--i:${i}"></i>`).join('')

// ---------- somebody filmed ----------
class Person {
  constructor(el, still, rest) { this.el = el; this.films = {}; this.rested = rest; this.rate = 1; this.still = el.appendChild(Object.assign(new Image(), { src: src(still), alt: '', className: 'on' })) }
  film(id) { if (this.films[id]) return this.films[id]; const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', loop: id === this.rested }); v.src = src(`/app/a/${id}.${/Chrome|Firefox/.test(navigator.userAgent) ? 'webm' : 'mov'}`); this.el.append(v); return this.films[id] = v }
  show(id) { this.still.classList.toggle('on', !id); for (const k in this.films) { this.films[k].classList.toggle('on', k === id); if (k !== id) this.films[k].pause() } }
  first(v) { return v.play().then(() => new Promise((r) => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(r) : requestAnimationFrame(r))) }
  play(id) { this.now = id; const v = this.film(id); v.currentTime = 0; v.playbackRate = this.rate; return new Promise((over) => { v.onended = () => { if (this.now === id) this.rest(); over() }; this.first(v).then(() => this.now === id && this.show(id), over) }) }
  rest() { this.now = ''; if (calm || !this.rested) return this.show(''); const id = this.rested; this.now = id; const v = this.film(id); this.first(v).then(() => this.now === id && this.show(id), () => {}) }
  stop() { this.now = ''; this.show('') }
}
const cam = new Person($('#cam'), '/app/a/rest3.webp', 'rest3'), signer = new Person($('#who'), '/app/a/rest1.webp')

// ---------- the line is Kakite: it moves as much as the hands really do, yours or the signer's ----------
const N = 26, wave = Array(N).fill(0), path = $('#hand path'); let phase = 0
;(function draw() {
  const p = stand.dataset.up && signer.now ? signer : cam, v = p.films[p.now], l = LEVELS[p.now], level = v && l && !v.paused ? Math.min(1, (l[Math.floor(v.currentTime * 30)] ?? 0) / 3) : coming ? .22 : 0
  wave.push(wave.at(-1) + (level - wave.at(-1)) * .35); wave.shift(); phase += .22
  const few = you.dataset.size === 'small' ? .5 : 1.15, y = (i) => 13 + Math.sin(i * few - phase) * wave[i] * 11, x = (i) => i / (N - 1) * 196 + 2
  let d = `M${x(0)} ${y(0)}`; for (let i = 1; i < N; i++) d += `Q${x(i - 1)} ${y(i - 1)} ${(x(i - 1) + x(i)) / 2} ${(y(i - 1) + y(i)) / 2}`
  path.setAttribute('d', d); requestAnimationFrame(draw)
})()

// ---------- the notch: three sizes, and whatever it has to say ----------
let size = 'line', mode = '', saying = 0, wide = 0, camera = false, run = 0, idle, wait, was = null
var coming = false, notch = 0
function shape(to, kind = '', html = '', w = 300) { saying++; size = to; mode = kind; you.dataset.size = to; you.dataset.kind = kind; inn.innerHTML = html; wide = w; fit() }
function fit() {
  const top = mac() ? 34 : 0, has = inn.childNodes.length > 0, big = size === 'big', small = size === 'small'
  let W = big ? 252 : small ? (mac() ? 292 : 172) : mac() ? 196 : 104, H = big ? top + 200 : small ? (mac() ? 34 : 45) : mac() ? 34 : 15; const from = big ? top + 196 : small ? (mac() ? 44 : 50) : top + 12
  if (has) { W = Math.min(stage.clientWidth - 46, Math.max(W, wide + 36)); inn.style.setProperty('--in', W - 36 + 'px'); inn.style.top = from + 'px'; H = from + inn.offsetHeight + 15 }
  const says = has || size !== 'line' ? H : 0; if (!mac() && !stand.dataset.up && says !== notch) { notch = says; lay(false) }
  for (const [k, v] of [['--W', W + 'px'], ['--H', H + 'px'], ['--r', (has ? 26 : big ? 30 : small && !mac() ? 18 : size === 'line' && !mac() ? 10 : 13) + 'px']]) you.style.setProperty(k, v)
}
const settle = () => { shape(camera ? 'small' : 'line') }, line_ = (s) => `<p class="tells">${s}</p>`, pills = (list, c = 'mid') => `<div class="pills ${c}">${list.map(([d, l, x = '']) => `<button data-do="${d}" ${x}>${l}</button>`).join('')}</div>`
function tell(html, { ms = 4000, w = 280, kind = 'says' } = {}) { shape(camera ? 'small' : 'line', kind, html, w); const id = saying, go = () => { if (id !== saying) return; you.matches(':hover') ? setTimeout(go, 900) : settle() }; if (ms) setTimeout(go, ms) }
const say = (s) => { hint.textContent = s; hint.style.color = '#fff' }
const clock = (id = run) => (ms) => new Promise((ok) => setTimeout(() => id === run && ok(), ms)) // stops for good when something new begins
function open(to = 'big') { if (!mac() && HOME.front === 'paper') to = 'small'; camera = true; cam.rest(); shape(to) } function close() { camera = false; cam.stop(); pic.className = 'pic'; shape('line') }

// ---------- where they stand: on the lower edge, right beside your words, never on them ----------
let moved = null, bigger = false, taken = [], kept = null
const around = () => { const l = taken.length ? taken : $$('.s.has'); return l.length ? l.map(rect).reduce((a, b) => ({ left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) })) : null }
// in Kakite's own page they stand behind the paper, on its upper edge, as in step 4. The paper makes room
const sheet = $('.paper'); let full = 0
function lay(up) {
  const H = stage.clientHeight, tall = up ? Math.round(Math.max(170, H * (bigger ? .46 : .36))) : 0, head = up ? 26 + tall : Math.max(44, notch + 14), sunk = up || notch > 0
  sheet.style.maxHeight = 'none'; full = sheet.scrollHeight; const top = up ? head : Math.max(head, HOME.spot(full, H)); sheet.style.maxHeight = (sunk ? H - top - 26 : HOME.most(H)) + 'px'; sheet.style.top = top + 'px'; HOME.lay(full, H, head, sunk)
  if (up) { const w = tall * 1.225, r = rect(sheet); stand.style.setProperty('--w', w + 'px'); stand.style.setProperty('--x', r.right - w * .97 + 'px'); stand.style.setProperty('--y', H - top - 4 + 'px') } else stand.style.setProperty('--y', '0px')
}
function place(words) {
  stand.classList.toggle('worded', !!words); const phone = document.documentElement.dataset.view === 'phone'; stand.style.setProperty('--b', words ? (phone ? '70px' : '86px') : '0px'); if (stand.parentElement !== stage) return; if (!mac()) return lay(true)
  const W = stage.clientWidth, H = stage.clientHeight, r = around(); let w = Math.max(320, H * (bigger ? .5 : .36) * 1.225)
  const tall = w / 1.225 + (words ? 86 : 0), free = (x) => x >= 6 && x + w <= W - 6 && (!r || x + w * .1 >= r.right || x + w * .9 <= r.left || r.bottom < H - tall)
  const beside = r ? [Math.min(r.right + 14, W - w - 10), r.left - w - 14, 10] : [W - w - 40]; let x = [moved, ...beside].find((x) => x !== null && free(x))
  if (words && document.documentElement.dataset.view === 'desk') { if (r) w = Math.max(220, Math.min(w, (H - r.bottom - 90) * 1.225)); x = W - w - 36 } // on the page's desk: under the window, right of the dock
  if (phone) { w = Math.min(W - 16, (H - 44 - Math.min(H * .4, 226) - (words ? 74 : 6)) * 1.225, 440); x = (W - w) / 2 } // on a phone: under the window, in the middle
  if (x === undefined) { w = Math.max(250, W - r.right - 12); x = W - w - 4 } // no room at all: smaller, before they'd ever stand on your words
  stand.style.setProperty('--w', w + 'px'); stand.style.setProperty('--x', x + 'px')
}
function rise() { signer.stop(); stand.dataset.up = 1 } function leave() { if (!mac() && stand.parentElement === stage) lay(false); delete stand.dataset.up; delete stand.dataset.words; const id = run; setTimeout(() => { if (!stand.dataset.up) signer.stop() }, 520); return id }
const mark = (els, secs) => { const n = els.reduce((a, e) => a + e.textContent.length, 0); let d = 0; for (const e of els) { const t = e.textContent.length / n * secs; e.classList.remove('goes'); e.style.setProperty('--t', t + 's'); e.style.setProperty('--d', d + 's'); d += t; e.classList.add('has') } }
const unmark = () => $$('.s.has').forEach((e) => { e.classList.add('goes'); e.classList.remove('has', 'now') }), now = (e) => { $$('.s.has').forEach((x) => { x.style.setProperty('--t', '.3s'); x.style.setProperty('--d', '0s'); if (x !== e) x.classList.remove('now') }); e?.classList.add('now') }
const words = (text, small = '') => { base.innerHTML = (small ? `<small>${small}</small>` : '') + `<div><span>${esc(text)}</span></div>` }

// ---------- signing it to you ----------
let offers = false, waits = false, pos = 0, last = -1e9 // the first time somebody has to come: about 4 seconds. After that they're there at once
async function signs(list, o = {}) { // list: [{ el?, film, text }]
  const id = ++run, t = clock(id), first = o.wait ?? (performance.now() - last < 60000 ? 1200 : 3700); kept = { list, o }; pos = o.from ?? 0; waits = false; clearTimeout(idle); system.innerHTML = ''; signit()
  const stays = mode === 'panel' && you.matches(':hover'); if (o.camera !== false && !camera) open('small'); else if (!stays && (o.camera !== false || !o.words)) shape(camera ? 'small' : 'line'); taken = o.all ?? list.map((l) => l.el).filter(Boolean); taken[0]?.scrollIntoView({ block: 'nearest' })
  if (taken.length) mark(taken, Math.min(first / 1000 - .3, 2.8)); getSelection().removeAllRanges(); coming = true; signit(); await t(first)
  if (o.late) { shape(size, 'says', line_('Signing is on its way.'), 230); await t(2600); settle() }
  coming = false; last = performance.now(); place(!!o.words); if (o.words) words(list[pos].text, o.small); rise(); if (o.note) { offers = true; mac() ? shape(size, 'ask', line_('The short version.') + pills([['whole', 'All of it · 1 min', 'class="main"']]), 230) : signit() } await t(calm ? 120 : 620)
  for (const [i, l] of list.entries()) { if (i < (o.from ?? 0)) continue; if (o.words && i !== pos) words(l.text, o.small); pos = i; if (l.el) { now(l.el); l.el.scrollIntoView({ block: 'nearest' }) } runs(l.film); await signer.play(l.film); if (id !== run) return; last = performance.now(); await t(180) }
  await t(220); done(o)
}
function runs(film) { const s = $('span', base); if (!s) return; s.style.setProperty('--secs', (signer.film(film).duration || 2) / signer.rate + 's'); requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('run'))) }
function done(o = {}) { run++; coming = false; now(null); unmark(); taken = []; leave(); signit(); if (o.note) { idle = setTimeout(() => { offers = false; signit(); close() }, 7000); return } offers = false; if (camera) settle(); else shape('line'); idle = setTimeout(() => { if (!stand.dataset.up) close() }, 6000) }
const busy = () => !!stand.dataset.up || coming
function stop() { halt(); done() }
function hold() { const l = kept; halt(); leave(); now(null); waits = true; signit(); if (mac() || camera) shape(camera ? 'small' : 'line', 'ask', pills([['on', 'Go on', 'class="main"']]), 160); kept = l; clearTimeout(idle); idle = setTimeout(() => { waits = false; done() }, 9000) } // nobody stands there waiting: they go, your words stay marked, and one press brings them back

// ---------- what you highlighted ----------
const picked = () => { const s = getSelection(); return s.rangeCount && !s.isCollapsed ? $$('.s').filter((e) => e.offsetParent && s.containsNode(e, true)) : [] }
const known = (els) => els.filter((e) => e.dataset.film).map((el) => ({ el, film: el.dataset.film, text: el.textContent }))
function highlighted(els, o = {}) {
  const has = known(els); if (!has.length) { getSelection().removeAllRanges(); if (!camera) open('small'); mark(els, 1.4); say('In the real app any sentence is signed. The films I have here: the three about the rent, Friday and Maya, and Daniel’s question.'); return setTimeout(() => { unmark(); close() }, 3200) }
  const many = els.length > 5; if (has.length < els.length && !many) say('In the real app all of it is signed. Here only the sentences I have a film for.')
  signs(has, { all: many ? els : has.map((l) => l.el), note: many, ...o })
}
function key() {
  if (busy()) return stop(); const els = picked(); clearTimeout(idle); if (els.length) return highlighted(els)
  if (camera) return close(); open(); say('Nothing is highlighted, so the key does what it always does.'); idle = setTimeout(close, 9000)
}
let tips = 0, tip // the first three times you highlight something
document.addEventListener('selectionchange', () => { signit(); clearTimeout(tip); if (!mac() || tips >= 3 || busy() || camera) return; tip = setTimeout(() => { if (getSelection().toString().length < 12 || busy() || !picked().length || size !== 'line') return; tips++; tell(line_('Press ⌥ Space, and I’ll sign it.'), { ms: 4200, w: 280 }) }, 450) })
function signit() { const b = $('.signit'), at = document.activeElement; b.textContent = busy() ? 'Stop' : waits ? 'Go on' : picked().length ? 'Sign that to me' : 'Sign it to me'; $('.wholeof').hidden = !offers; $('.asks .ask').hidden = offers; if (at?.closest('.asks') && !at.checkVisibility()) b.focus({ preventScroll: true }) }

// ---------- your hands go up: they stop, and it watches you ----------
function hands() { const l = kept?.list; halt(); now(null); leave(); coming = false; signit(); if (!l) unmark(); open('big'); clearTimeout(idle); idle = setTimeout(() => { unmark(); taken = []; close() }, 12000) }
const SAY = { letter: ['Sign me the letter from Harbor Garages.', ''], shorter: ['Make it shorter.', 'u2'], this: ['Sign this to me.', 'u3'] }
async function sign(k) {
  const els = picked(), from = els.length ? known(els) : kept?.list ?? [], [text, film] = SAY[k]; if (busy()) hands(); const id = ++run, t = clock(id); clearTimeout(idle); if (k === 'letter' && HOME.front === 'paper') desk('blank'); if (!camera) { open('big'); await t(900) }
  shape('small', 'words', `<p class="said-by-you"><span class="all"></span></p>`, film ? 300 : 390); const all = $('.all', inn), v = film ? cam.film(film) : {}, over = film ? cam.play(film) : t(1900); if (!film && !telling) say('There’s no film of this sentence yet, so your hands stay still here.')
  for (const w of text.split(' ')) { await t((v.duration || 1.9) * 760 / text.split(' ').length); all.append(all.childNodes.length ? ' ' : ''); const e = all.appendChild(Object.assign(document.createElement('i'), { textContent: w })); fit(); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('on'))) }
  await over; if (id !== run) return; you.style.setProperty('--reads', '.7s'); you.classList.add('reads'); await t(800); you.classList.remove('reads')
  if (k === 'letter') return looks()
  if (!from.length && k === 'this' && !mac() && HOME.front === 'paper') return settle(), highlighted(all_()) // what you sign is about the paper in front
  if (!from.length) { say('Highlight something first, or press a voice message. Then sign it.'); return tell(line_('Show me what.'), { ms: 3000, w: 160 }) } settle()
  signs(k === 'shorter' && from.some((l) => l.film === 'before') ? from.filter((l) => l.film === 'before') : from, { wait: 1200, words: !from[0].el })
}

// ---------- the web: you ask for the letter, and nothing is pasted ----------
let other = '', telling = false
const GMAIL = `<img src="${src('/app/a/gmail.svg')}" alt="">`, all_ = () => $$('.paper .letter .s')
function desk(to, from) { const was_ = HOME.front; if (from) $('#from').innerHTML = from === 'gmail' ? GMAIL + 'Gmail, 30 December' : '30 December'; if (to === 'blank' && was_ === 'paper') HOME.had(true); if (to === 'paper') HOME.had(false); const at = document.activeElement, home = at?.closest('.h-menu, .h-blank, .h-tray, .paper'); HOME.to(to); lay(false); signit(); if (home && was_ !== to) (to === 'paper' ? $('.signit') : $('.h-acts .main')).focus({ preventScroll: true }) } // with only the keyboard you're on the new paper too
async function looks() {
  const id = ++run, t = clock(id), how = other; other = ''; clearTimeout(idle); if (!camera) open('small')
  if (how === 'nogmail') return shape('small', 'ask', line_('I can’t read your email yet.') + pills([['connect', GMAIL + 'Connect Gmail', 'class="main"']]), 260)
  shape('small', 'says', line_(GMAIL + 'Looking in Gmail'), 200); coming = true; await t(1900); coming = false
  if (how === 'none') { tell(line_('There’s no letter from Harbor Garages in your Gmail.'), { ms: 0, w: 280 }); idle = setTimeout(close, 6000); return }
  if (how === 'two') return shape('small', 'ask', line_('Two letters from Harbor Garages. Which one?') + pills([['thisone', 'Today, the rent', 'class="main"'], ['thatone', '3 December, the gates']]), 380)
  settle(); desk('paper', 'gmail'); await t(calm ? 80 : 650); highlighted(all_(), { wait: 2600 }) // Sign-Speak's place can be asked for while it's still looking, so nobody waits twice
}
// a tab you share. The small window comes first: a browser only opens it right after you pressed something
const POP = { pick: '<b>Pick the tab with your video</b><span>Tick “Also share tab audio”, or I can’t hear it.</span>', ready: '<b>Press play, and I’ll sign it</b>', deaf: '<b>I can’t hear this tab</b><span>Share it again, and tick “Also share tab audio”.</span><button data-do="tabshare">Share again</button>', no: '<b>OK. Nothing is shared</b>' }
let deaf = false; const pop = (k) => { $('#popped').hidden = !k; $('#pop').innerHTML = POP[k] ?? '' }

// ---------- something can be heard ----------
let heard = true, never = {}, playing = {}
function ticks(k) { const m = playing[k], els = $$(`[data-media=${k}]`), M = MEDIA[k]; let at = performance.now(); (function go() { if (playing[k] !== m) return; const n = performance.now(); if (m.on) m.t = Math.min(M.secs, m.t + (n - at) / 1000); at = n; els.forEach((e) => { (e.querySelector('.bars') ?? e).style.setProperty('--p', m.t / M.secs); e.classList.toggle('big', k !== 'mom' && m.t > 6) }); if (m.t >= M.secs) { m.on = false; delete playing[k]; els.forEach((e) => { e.classList.remove('plays'); setTimeout(() => playing[k] || (e.querySelector('.bars') ?? e).style.setProperty('--p', 0), 900) }); return } requestAnimationFrame(go) })() }
function begin(k, from = 0) { playing[k] = { t: from, on: true }; $$(`[data-media=${k}]`).forEach((e) => e.classList.add('plays')); ticks(k) }
const silence = () => { for (const k in playing) delete playing[k]; $$('[data-media]').forEach((e) => { e.classList.remove('plays', 'big'); (e.querySelector('.bars') ?? e).style.setProperty('--p', 0) }) }
function press(k) { const m = playing[k]; if (m) { m.on = !m.on; $$(`[data-media=${k}]`).forEach((e) => e.classList.toggle('plays', m.on)); return } for (const o in playing) delete playing[o]; begin(k); if (never[MEDIA[k].app]) return say(`You said not in ${MEDIA[k].app === 'slack' ? 'Slack' : 'WhatsApp'}.`); if (!mac() && (k !== 'tab' || deaf || $('#popped').hidden)) return; heard ? hear(k) : mayI(k) }
const LOGO = { slack: 'slack.svg', whatsapp: 'whatsapp-icon.svg' }, what = (k) => `<img src="${src('../a/' + LOGO[MEDIA[k].app])}" alt="">${MEDIA[k].name}`
async function hear(k, o = {}) { // the words are there as they're spoken. The signer is about a second behind, stops when it stops, and goes when it's over
  const id = ++run, t = clock(id), M = MEDIA[k], clip = $$(`[data-media=${k}]`).find((e) => e.offsetParent); was = k; clearTimeout(idle); unmark(); camera = false; pic.className = 'pic'; taken = clip ? [clip] : []; kept = { list: M.says.map(([, film, text]) => ({ film, text })), o: { words: true, camera: false } }
  if (mac()) shape('line', 'says', `<div class="one">${line_(what(k))}${pills([['notthis', 'Not this one']])}</div>`, 290); coming = true
  for (const [i, [at, film, text]] of M.says.entries()) {
    while ((playing[k]?.t ?? 99) < at) { if (i && playing[k] && !playing[k].on && stand.dataset.up) { leave(); await t(200) } await t(60) } // you paused it: nobody stands there waiting
    if (!stand.dataset.up) { await t(i ? 700 : 1500); if (id !== run) return; words(text); place(true); stand.dataset.words = 1; coming = false; rise(); // on the page the words and the person come together
      await t(calm ? 100 : 560) } else { words(text); place(true); await t(1000) } runs(film); last = performance.now(); await signer.play(film); if (id !== run) return
  }
  while (playing[k]) await t(80); await t(350); taken = []; run++; leave(); shape('line'); signit()
}
async function mayI(k) { shape('line', 'ask', line_('Somebody’s talking. Shall I sign it?') + pills([['yes', 'Yes', 'class="main"'], ['no', 'No']]), 290); was = k }
function macAsk() { system.innerHTML = `<div class="ask-mac" role="dialog" aria-label="The Mac’s own question"><img src="${src('/app/a/kakite-icon.webp')}" alt=""><h4>Allow “Kakite” to hear the sound of this computer?</h4><p>So I can sign what somebody says.</p><div><button data-do="no">Don’t Allow</button><button data-do="allow">Allow</button></div></div>` }

// ---------- what you can press ----------
const DO = {
  close: () => (halt(), done(), close()), stop: hold, on: () => kept && signs(kept.list, { ...kept.o, note: null, from: pos, wait: 350 }), whole() { say('In the real app every sentence is signed now, one after another. Here you see the three I have a film for again.'); const l = kept; signs(l.list, { ...(camera ? {} : { camera: false }), wait: 500, all: $$('.s').filter((e) => e.offsetParent && e.closest('.letter')) }) },
  // again: this sentence. Twice quickly: the one before
  again() { if (!kept) return; const t = performance.now(), back = t - pressed < 2500; pressed = t; signs(kept.list, { ...kept.o, note: null, from: busy() ? Math.max(0, pos - (back ? 1 : 0)) : 0, wait: 350 }) }, slower() { signer.rate = signer.rate < 1 ? 1 : .65; const v = signer.films[signer.now]; if (v) v.playbackRate = signer.rate; panel() }, bigger() { bigger = !bigger; place(stand.classList.contains('worded')); panel() },
  signit() { if (busy()) return hold(); if (waits) return DO.on(); const els = picked(); highlighted(els.length ? els : $$('.s').filter((e) => e.offsetParent), camera ? {} : { camera: false }) }, retry() { settle(); const f = kept; f && signs(f.list, { ...f.o, wait: 1400 }) },
  yes() { shape('line'); if (mac()) macAsk(); else hear(was) }, allow() { heard = true; system.innerHTML = ''; silence(); say('From now on this happens by itself.'); setTimeout(() => press(was), 500) }, no() { system.innerHTML = ''; tell(line_('OK. You can say yes in You.'), { ms: 2600, w: 230 }) },
  notthis() { const k = was; halt(); leave(); taken = []; coming = false; tell(line_('OK.') + pills([['never', `Never in ${MEDIA[k].app === 'slack' ? 'Slack' : 'WhatsApp'}`]]), { ms: 5200, w: 200, kind: 'ask' }) }, never() { never[MEDIA[was].app] = true; tell(line_('Never in this app. You can change it in You.'), { ms: 3000, w: 250 }) },
  pick(b) { const k = b.dataset.k; hear(k) }, choose() { $('#chooser').hidden = true; deaf = !$('.also input').checked; tabs(true); pop(deaf ? 'deaf' : 'ready'); if (deaf) say('The tab came without its sound.') }, nochoose() { $('#chooser').hidden = true; if (!$('#tabpage').hidden) return pop(deaf ? 'deaf' : 'ready'); pop('no'); const id = run; setTimeout(() => id === run && pop(''), 1700) }, unshare() { halt(); silence(); tabs(false) },
  unpop() { halt(); $('#chooser').hidden = true; if ($('#tabpage').hidden) return pop(''); leave(); pop(''); $('#sharing').hidden = true; say('You closed it, so nothing is shared any more.') },
  // the web's Home
  home: () => { if (busy()) stop(); if (!$('#tabpage').hidden) DO.unshare(); close(); desk('blank') }, letter: () => { if (!$('#tabpage').hidden) DO.unshare(); close(); desk('paper', 'gmail'); say('Highlight something, or press the button.') }, ready() { HOME.to('blank'); open('big'); say('It watches you. Press a sentence below.'); clearTimeout(idle); idle = setTimeout(close, 12000) }, plus: (b) => HOME.menu(b), file() { desk('paper', 'file'); say('In the real app you pick a file. Here it’s this letter.') },
  async tabshare() { $('.h-menu')?.remove(); if (other === 'firefox') { other = ''; return tell(line_('Your browser doesn’t give me the sound. In Chrome or Edge I can hear it, and in the Mac app.'), { ms: 7000, w: 330 }) } const id = ++run; close(); pop('pick'); say('The small window opens first. The one in the middle is the browser’s own.'); await nap(700); if (id === run) $('#chooser').hidden = false },
  thisone() { settle(); desk('paper', 'gmail'); const id = run; setTimeout(() => id === run && highlighted(all_(), { wait: 2600 }), 650) }, thatone() { say('In the try there’s only the one about the rent.'); DO.thisone() }, async connect() { say('Google’s own page comes now. That’s step 6. Then you’re back here, and it goes on by itself.'); await nap(1500); looks() },
}
function halt() { run++; coming = offers = waits = false; const v = signer.films[signer.now]; v?.pause() }
const pressable = () => coming || stand.dataset.up ? [['stop', 'Stop'], ['again', 'Again'], ['slower', 'Slower', `aria-pressed="${signer.rate < 1}" class="${signer.rate < 1 ? 'on' : ''}"`], ['bigger', bigger ? 'Smaller' : 'Bigger']] : picked().length ? [['signit', 'Sign it to me', 'class="main"']] : kept && camera ? [['again', 'Again']] : []
function panel() { const l = pressable(); if (l.length) shape(size === 'big' ? 'small' : size, 'panel', pills(l), l.length > 2 ? 330 : 160) }
document.addEventListener('mousedown', (e) => { if (e.target.closest('#you, #stand, .signit, .try button, .dock, .playit, .clip')) e.preventDefault() }) // never takes away what you highlighted
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) DO[b.dataset.do]?.(b); const p = e.target.closest('.playit, .clip'); if (p) press(p.closest('[data-media]').dataset.media); const f = e.target.closest('[data-front]'); if (f) front(f.dataset.front) })
you.onpointerenter = () => { clearTimeout(wait); if (['ask', 'says', 'words'].includes(mode) || size === 'big') return; wait = setTimeout(panel, 200) }; you.onpointerleave = () => { clearTimeout(wait); if (mode === 'panel') wait = setTimeout(settle, 350) }
let pressed = 0, drag = null // they stand on the edge, and you push them along it
stand.onpointerdown = (e) => { if (stand.parentElement !== stage || !mac()) return; stand.setPointerCapture(e.pointerId); drag = e.clientX / Z - parseFloat(stand.style.getPropertyValue('--x')); stand.classList.add('held') }
stand.onpointermove = (e) => { if (drag === null) return; moved = Math.max(0, Math.min(stage.clientWidth - stand.offsetWidth, e.clientX / Z - drag)); stand.style.setProperty('--x', moved + 'px') }; stand.onpointerup = stand.onpointercancel = () => { drag = null; stand.classList.remove('held') }

// ---------- your apps ----------
let z = 10
function front(app) { if (!mac()) return; const w = $(`[data-app=${app}]`); $$('.win').forEach((x) => x.classList.toggle('front', x === w)); w.style.setProperty('--z', ++z); $('#menuname').textContent = { gmail: 'Chrome', slack: 'Slack', whatsapp: 'WhatsApp' }[app] }
stage.addEventListener('pointerdown', (e) => { story++; const w = e.target.closest('.win'); if (w && !w.classList.contains('front')) front(w.dataset.app) }, true)
$('.h-ask').addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const said = e.target.textContent; if (!said.trim()) return; story++; if (/letter|garage/i.test(said)) { e.target.textContent = ''; looks() } else say('Here only the letter from Harbor Garages is there. Everything else you can type is step 4.') })
document.addEventListener('keydown', (e) => { if (e.altKey && e.code === 'Space') { e.preventDefault(); story++; key() } if (e.key === 'Escape') esc_() })
const esc_ = () => { if ($('.h-menu')) return $('.h-menu').remove(); if (!$('#chooser').hidden) return DO.nochoose(); if (system.innerHTML) return DO.no(); if (was && playing[was] && busy()) return DO.notthis(); if (busy()) stop(); else if (camera) close() }
function tabs(on) { delete stand.dataset.words; $('#tabpage').hidden = !on; $('#sharing').hidden = !on; pop(on ? 'ready' : ''); halt(); delete stand.dataset.up; (on ? $('#popped') : stage).append(stand); if (!on) stage.insertBefore(stand, you); if (!mac()) lay(false); shape('line'); if (on) { stand.style.setProperty('--w', '356px'); say('This is your other tab. Press play, as always.') } }

// ---------- it shows you, by itself ----------
let story = 0
const tale = () => { const id = ++story; return (ms) => new Promise((ok) => setTimeout(() => id === story && ok(), ms)) }
function fresh(front_ = 'paper') { other = ''; deaf = telling = false; $('.also input').checked = true; HOME.fresh(); HOME.to(mac() ? 'paper' : front_); $('#from').textContent = '30 December'; halt(); delete stand.dataset.up; delete stand.dataset.words; signer.stop(); signer.rate = 1; unmark(); $$('.s.goes').forEach((e) => e.classList.remove('goes')); taken = []; kept = null; moved = null; bigger = false; was = null; heard = true; never = {}; last = -1e9; clearTimeout(idle); clearTimeout(tip); silence(); system.innerHTML = ''; $('#chooser').hidden = true; tabs(false); getSelection().removeAllRanges(); close(); z = 10; $$('.mail, .paper').forEach((m) => m.scrollTop = 0); front('gmail'); signit() }
const kbd = async (S, ...k) => { const p = $('#press'); p.innerHTML = k.map((x) => `<kbd>${x}</kbd>`).join(''); p.className = 'on'; await S(420); p.className = 'on down'; await S(150); setTimeout(() => p.className = '', 500) } // what you'd press yourself
async function pull(S, els) { // the way a mouse highlights: from the first letter to the last
  const a = els[0].firstChild, b = els.at(-1).firstChild, s = getSelection(), n = 14; els.at(-1).scrollIntoView({ block: 'nearest' }); tips = 9
  for (let i = 1; i <= n; i++) { const e = els[Math.min(els.length - 1, Math.floor((i - .01) / n * els.length))].firstChild, part = els.length * i / n - els.indexOf(e.parentElement); s.setBaseAndExtent(a, 0, e, Math.max(1, Math.round(e.length * Math.min(1, part)))); await S(34) } s.setBaseAndExtent(a, 0, b, b.length)
}
const film = (f) => $$(`[data-film=${f}]`).find((e) => e.offsetParent), ends = async (S) => { while (busy() || Object.keys(playing).length) await S(120) }
const lastTwo = async (S) => { await pull(S, [film('before'), film('ask')]); await S(350) }
async function show() {
  const S = tale(); fresh('blank'); say('Watch. Or press anything, and it’s yours.'); await S(1100)
  if (mac()) {
    say('You highlight what you want to have signed.'); await lastTwo(S)
    say('You press ⌥ Space, and leave your hands down.'); await kbd(S, '⌥', 'Space'); key(); await S(400); await ends(S); await S(1500); say('Daniel sent a video. You press play, and nothing else.'); front('slack'); await S(1100); press('daniel'); await S(300); await ends(S); await S(900); say('A voice message from Mom.'); front('whatsapp'); await S(1000); press('mom'); await S(300); await ends(S); await S(500)
    say('Now you: highlight something in the letter, and press ⌥ Space.'); front('gmail')
  } else {
    telling = true; say('This is Home. You ask for the letter, and nothing is pasted.'); await S(900); sign('letter'); while (HOME.front !== 'paper') await S(100); say('It came from the Gmail you connected.'); while (!stand.dataset.up) await S(100); await ends(S); await S(900)
    say('Or you highlight one line, and press “Sign that to me”.'); await pull(S, [film('before')]); await S(500); DO.signit(); await S(400); await ends(S); await S(900)
    say('A video in another tab: back on Home, you press “Add a file or a tab”.'); DO.home(); await S(1100); HOME.menu($('[data-do=plus]')); await S(1200); DO.tabshare(); await S(3000); say('You pick the tab, and press Share.'); await S(700); DO.choose(); await S(1500); press('tab'); await S(300); await ends(S); await S(1200); DO.unshare(); telling = false; say('Now you: press Sign, or “Add a file or a tab”.')
  }
}
const all = () => $$('.s').filter((e) => e.offsetParent && e.closest('.letter')), go = (f, ...x) => async (S) => { fresh(); await S(500); await f(S, ...x) }, home_ = (f) => async (S) => { fresh('blank'); await S(700); await f(S) }
const IF = { // name: [what it says, only on (1 the Mac, 2 the web), what happens]
  whole: ['You highlight the whole letter', go(async (S) => { await pull(S, all()); await S(300); mac() ? (await kbd(S, '⌥', 'Space'), highlighted(all())) : DO.signit() })],
  hands: ['Your hands go up while they sign', go(async (S) => { await lastTwo(S); highlighted(picked()); await S(5600); say('Your hands go up. They stop, and it watches you.'); hands(); await S(1300); sign('shorter') })],
  voice: ['A voice message', 1, go(async (S) => { front('whatsapp'); await S(900); press('mom') })], video: ['A video', 1, go(async (S) => { front('slack'); await S(900); press('daniel') })],
  ask: ['You ask for a letter', 2, home_(async (S) => { sign('letter') })],
  two: ['There are two letters from them', 2, home_(async (S) => { other = 'two'; sign('letter') })], none: ['There’s no such letter', 2, home_(async (S) => { other = 'none'; sign('letter') })], nogmail: ['Gmail isn’t connected', 2, home_(async (S) => { other = 'nogmail'; sign('letter') })],
  tab: ['A video in another tab', 2, home_(async (S) => { say('You press “Add a file or a tab”.'); HOME.menu($('[data-do=plus]')); await S(1100); DO.tabshare() })],
  deaf: ['You forgot to share the sound', 2, home_(async (S) => { DO.tabshare(); await S(1300); $('.also input').checked = false; say('The sound isn’t ticked.'); await S(1300); DO.choose() })],
  firefox: ['Your browser is Firefox or Safari', 2, home_(async (S) => { HOME.menu($('[data-do=plus]')); await S(1100); other = 'firefox'; DO.tabshare() })],
  first: ['The first time something can be heard', 1, go(async (S) => { heard = false; front('whatsapp'); await S(900); press('mom'); say('It asks once. The second window is the Mac’s own.') })],
  not: ['You don’t want this one', 1, go(async (S) => { front('slack'); await S(700); press('daniel'); await S(3600); say('You press “Not this one”, or Escape.'); DO.notthis() })],
  laugh: ['A sound without words', 1, go(async (S) => { front('slack'); await S(700); begin('daniel'); playing.daniel.t = -2.6; tell(line_('Laughing'), { ms: 1900, w: 120 }); await S(2100); hear('daniel') })],
  both: ['Two things talk at once', 1, go(async (S) => { front('slack'); begin('daniel'); front('whatsapp'); await S(600); begin('mom'); playing.mom.t = -3; playing.daniel.t = -6; shape('line', 'ask', line_('Two things are talking. Which one?') + pills([['pick', what('daniel'), 'data-k="daniel"'], ['pick', what('mom'), 'data-k="mom"']]), 350) })],
  next: ['You go on with the next line', go(async (S) => { await pull(S, [film('before')]); highlighted(picked()); await S(300); await ends(S); await S(700); say('The next one comes without the wait.'); await pull(S, [film('ask')]); highlighted(picked()) })],
  right: ['Your words are on the right', 1, go(async (S) => { front('slack'); await S(600); await pull(S, [$('#help')]); await S(300); say('They come up on whichever side is free.'); highlighted(picked()) })],
  spanish: ['It’s in Spanish', 1, go(async (S) => { front('slack'); const q = $('#help'); q.textContent = '¿Quieres que te ayude?'; await S(700); await pull(S, [q]); await S(300); signs([{ el: q, film: 'help1', text: 'Do you want me to help you?' }], { words: true, small: 'From Spanish' }) })],
  late: ['They take longer', go(async (S) => { await lastTwo(S); signs(known(picked()), { late: true }) })],
  cant: ['Nobody can come', go(async (S) => { await lastTwo(S); const l = known(picked()); mark(l.map((x) => x.el), 1.4); taken = l.map((x) => x.el); getSelection().removeAllRanges(); open('small'); coming = true; await S(2600); coming = false; kept = { list: l, o: {} }; unmark(); shape('small', 'ask', line_('Sign-Speak isn’t answering. It isn’t you.') + pills([['retry', 'Try again', 'class="main"']]), 300) })],
  off: ['Zoom has your camera', go(async (S) => { await lastTwo(S); camera = true; pic.className = 'pic off'; signs(known(picked())); pic.className = 'pic off'; say('For watching, you don’t need a camera.') })],
  pass: ['A password is in it', 1, go(async (S) => { await lastTwo(S); say('Say these two lines were a password.'); getSelection().removeAllRanges(); tell(line_('I don’t look in here.'), { ms: 3400, w: 200 }) })],
  locked: ['The video is locked', 1, go(async (S) => { front('slack'); await S(700); begin('daniel'); await S(900); tell(line_('I can’t hear this video. Its maker blocked it.'), { ms: 5200, w: 250 }) })],
}
// ---------- the strip ----------
const set = { on: 'mac', light: 'light' }, mine = () => { $$('.togo').forEach((e) => e.hidden = !mac()); $$('.toweb').forEach((e) => e.hidden = mac()) }
function pick(k, v) { set[k] = v; root.dataset[k] = v; $$(`[data-pick=${k}] button`).forEach((b) => b.classList.toggle('on', b.value === v)); $('#whatif').innerHTML = '<option value="">nothing special</option>' + Object.entries(IF).filter(([, x]) => x[1] !== (mac() ? 2 : 1)).map(([n, x]) => `<option value="${n}">${x[0]}</option>`).join('') }
const hash = (n = '') => 0 && history.replaceState(null, '', '#' + [set.on, n, set.light].join('.'))
function if_(n) { const S = tale(); hash(n); $('#whatif').value = n; say(''); $('#help').textContent = 'Do you want me to help you?'; IF[n].at(-1)(S) }
$$('.seg button').forEach((b) => b.onclick = () => { const k = b.parentElement.dataset.pick, n = $('#whatif').value; pick(k, b.value); hash(n); $('#whatif').value = n; mine(); if (k === 'on') { story++; fresh(); room(); IF[n] && IF[n][1] !== (mac() ? 2 : 1) ? if_(n) : show() } })
$('#whatif').onchange = (e) => { if (e.target.value) if_(e.target.value); else { story++; hash(); fresh() } e.target.blur() }
$('#show').onclick = () => { hash(); $('#whatif').value = ''; show() }; $('#again').onclick = () => { story++; hash(); $('#whatif').value = ''; $('#help').textContent = 'Do you want me to help you?'; fresh('blank'); say(mac() ? 'Highlight something in the letter, and press ⌥ Space.' : 'This is Home. Press a sentence, or “Add a file or a tab”.') }
$$('[data-press]').forEach((b) => b.onclick = () => { story++; ({ key, esc: esc_, hands: () => { hands(); say('It watches you. Press a sentence.') } })[b.dataset.press]() })
$('#goto').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; story++; halt(); leave(); silence(); unmark(); taken = []; shape('line'); front(b.dataset.go); say({ gmail: 'Highlight something, and press ⌥ Space.', slack: 'Press play. Or highlight Daniel’s question.', whatsapp: 'Press play.' }[b.dataset.go]) }; $('#hands').onclick = (e) => { const b = e.target.closest('button'); if (b) { story++; sign(b.dataset.say) } }
addEventListener('resize', () => { room(); fit(); if (!mac()) lay(false); if (stand.dataset.up) place(stand.classList.contains('worded')) })

const [on, first, light] = location.hash.slice(1).split('.')
pick('on', on === 'web' ? 'web' : 'mac'); pick('light', light === 'dark' ? 'dark' : 'light'); room(); mine()
for (const f of ['new', 'before', 'ask', 'screen', 'big1', 'thanks1', 'late', 'help1']) signer.film(f); for (const f of ['rest3', 'u2', 'u3']) cam.film(f)
document.fonts.ready.then(() => { fresh(); parent.frameready?.(window) })
