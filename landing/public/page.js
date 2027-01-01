const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], body = document.body, join = $('#join'), calm = matchMedia('(prefers-reduced-motion: reduce)')
// every part of the page: its name, the prototype step that plays it, and how close the laptop stands. The laptop never leaves the notch: that's where you see yourself signing
const PART = [['write', 'messages', 'first'], ['both', 'messages', 'top'], ['voice', 'signed', 'close'], ['letter', 'signed', 'close'], ['kinder', 'changed', 'whole'], ['form', 'changed', 'form'], ['apps', '', 'gone'], ['questions', '', 'gone'], ['join', '', 'gone']], LAST = PART.length - 1
let now = -1, frames = {}, ready = new Set(), playing = ''
// on a phone, and a tablet held upright, there's one design: the laptop page without its laptop
const small = matchMedia('(max-width: 800px) and (min-height: 501px), (max-aspect-ratio: 1/1)')
const step = () => small.matches ? ($('#walk').offsetHeight - $('.pin').offsetHeight) / LAST : innerHeight * .9, laptop = () => body.dataset.view === 'laptop'
window.frameready = (w) => { const k = Object.keys(frames).find((n) => frames[n].contentWindow === w); if (!k) return; ready.add(k); if (PART[now]?.[1] === k) play(); const next = ['messages', 'signed', 'changed'].find((n) => !frames[n]); if (next) setTimeout(() => load(next), 250) }
function load(n) { if (frames[n]) return; const f = Object.assign(document.createElement('iframe'), { src: `app/${n}/index.html?view=${small.matches ? 'phone' : body.dataset.view}`, title: 'Kakite, working', tabIndex: -1 }); frames[n] = f; if (n !== 'messages') f.className = 'larger'; $('#screen').append(f); f.classList.toggle('on', PART[now]?.[1] === n) }
function play() { const [what, n] = PART[now] ?? []; for (const k of ready) if (k !== n && k === playing) { const w = frames[k].contentWindow; setTimeout(() => PART[now]?.[1] !== k && w.hush(), 320) } playing = n; if (n && ready.has(n)) frames[n].contentWindow.moment(what) }
window.replay = (w) => frames[PART[now]?.[1]]?.contentWindow === w && play()
function part(i, force) {
  if (i === now && !force) return; now = i; const [name, n] = PART[i]; body.dataset.part = name
  $$('.heads section').forEach((s, k) => { s.classList.toggle('on', k === i); s.inert = k !== i }); $$('[data-at]').forEach((b) => b.classList.toggle('on', b.dataset.at.split(' ').includes(String(i))))
  if (n) load(n); for (const k in frames) frames[k].classList.toggle('on', k === n || (!n && laptop() && k === 'changed'))
  $('#all').inert = name !== 'apps'; $('#ask').inert = name !== 'questions'; join.inert = name !== 'join'; if (name !== 'join') why(); camera(); play(); APPS.on(name === 'apps')
}
function camera() { // how close you are to the laptop
  const m = $('.mac'); if (!laptop()) return m.style.transform = ''
  if (small.matches) { m.style.transform = ''; body.style.setProperty('--said', $('#end').offsetHeight + 'px'); if (PART[now][1]) m.style.setProperty('--top', 66 + Math.max(...$$('.heads section').slice(0, 6).map((s) => s.offsetHeight)) + 16 + 'px'); return } // everywhere the same height, so the app doesn't jump
  const W = innerWidth, H = innerHeight, how = PART[now][2], sec = $$('.heads section')[now], T = 88 + sec.offsetHeight + H * (now ? .035 : .044); let s, y = T
  if (how === 'first') s = Math.min((W - 60) / 1400, Math.max(.5, (H - T - 6) / 700)); else if (how === 'whole') s = Math.min((W - 60) / 1400, (H - T - 14) / 804); else if (how === 'close') s = Math.min((W - 40) / 1232, (H - T) / 764); else s = Math.min(1.1 * W / 1232, (H - T) / (how === 'form' ? 610 : 500))
  if (how === 'gone') { s = .62; y = H + 60 } m.style.transform = `translate(${(W - 1232 * s) / 2}px, ${y}px) scale(${s})`
}

// ---------- your apps: one after another, or the one you point at ----------
const APPS = (() => {
  const box = $('#all'), all = $$('#all button'), N = all.length, wrap = (v, n) => ((v % n) + n) % n; let at = -1, run = 0, timer = 0, held = false, arch
  function say(i) { if (i === at) return; at = i; const b = all[i]; all.forEach((e) => e.classList.toggle('on', e === b)); $('#say').innerHTML = `<div><span><img src="${b.querySelector('img').src}" alt=""></span><b>${b.querySelector('b').textContent}</b><q>${b.dataset.line.split(' ').map((w, n) => `<i style="--n:${n}">${w}</i>`).join(' ')}</q></div>` }
  // The arch is Magic UI's "marquee integrations" (MIT), its springs and its flick, on our own icons and without React
  function Arch() {
    let pos = 0, v = 0, target = 0, idle = 0, drag = null
    return {
      frame(dt) {
        if (!drag) for (let n = Math.max(1, Math.ceil(dt / .008)), i = 0; i < n; i++) { const d = dt / n; if (calm.matches) { pos = target; continue } idle += d; if (idle > 2.4 && !held) { target++; idle = 0 } v += (62 * (target - pos) - 12.5 * v) * d; pos += v * d }
        const tile = all[0].offsetWidth, item = tile * 1.36, R = small.matches ? Math.min(innerWidth * 1.02, 720) : Math.min(innerWidth * .47, innerHeight * .84)
        all.forEach((e, i) => { const away = wrap(i - pos + N / 2, N) - N / 2, a = (away * item + item * .24 * Math.tanh(away * 1.6)) / R, near = Math.exp(-((away * 1.35) ** 2)), gone = Math.abs(a) > 1.4 || Math.abs(away) > N / 2 - .3; e.style.visibility = gone ? 'hidden' : ''; e.style.zIndex = near > .5 ? 1 : 0; e.style.transform = `translate(${Math.sin(a) * R}px, ${(1 - Math.cos(a)) * R}px) rotate(${a}rad) scale(${.86 + .5 * near})` })
        const i = wrap(Math.round(pos), N); if (i !== at && Math.abs(v) < 3) say(i)
      },
      show(i) { const away = wrap(i - Math.round(target), N); target = Math.round(target) + (away > N / 2 ? away - N : away); idle = 0 },
      grab(x, time) { drag = { x, time, from: pos, moved: false }; v = 0 },
      pull(x, time) { if (!drag) return; const s = Math.max(4, time - drag.time) / 1000; drag.time = time; if (Math.abs(x - drag.x) > 4) drag.moved = true; if (!drag.moved) return; const next = drag.from - (x - drag.x) / (all[0].offsetWidth * 1.36); v = v * .6 + (next - pos) / s * .4; pos = next },
      drop(time) { if (!drag) return false; const { moved } = drag; if (time - drag.time > 80) v = 0; if (moved) target = Math.round(pos + v * .3); drag = null; idle = 0; return moved },
    }
  }
  let dragged = false
  box.addEventListener('pointerdown', (e) => { if (laptop()) { dragged = false; arch.grab(e.clientX, e.timeStamp) } }); addEventListener('pointermove', (e) => { if (run && laptop()) arch.pull(e.clientX, e.timeStamp) }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (run && laptop()) dragged = arch.drop(e.timeStamp) })
  box.addEventListener('click', (e) => { const b = e.target.closest('[data-app]'); if (!b || dragged) return; laptop() ? arch.show(+b.dataset.app) : say(+b.dataset.app) })
  box.addEventListener('focusin', (e) => { if (!e.target.matches(':focus-visible')) return; held = true; laptop() ? arch.show(+e.target.dataset.app) : say(+e.target.dataset.app) }); box.addEventListener('focusout', () => held = false)
  // On the desk the icons grow under the pointer the way Magic UI's dock does (MIT): the closer, the larger, up to 140 pixels away
  box.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; held = true; if (laptop()) return; const near = all.map((b) => { const r = b.firstElementChild.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); b.style.setProperty('--big', calm.matches ? 1 : 1 + .3 * Math.max(0, 1 - d / 140)); return d }), i = near.indexOf(Math.min(...near)); if (near[i] < 80) say(i) })
  box.addEventListener('pointerleave', () => { held = false; all.forEach((b) => b.style.removeProperty('--big')) })
  function from() { if (laptop()) return; const d = $('.dock [data-to="6"]').getBoundingClientRect(), g = box.getBoundingClientRect(); all.forEach((b, i) => { b.style.setProperty('--i', i); b.style.setProperty('--fx', d.left + d.width / 2 - g.left - b.offsetLeft - b.offsetWidth / 2 + 'px'); b.style.setProperty('--fy', d.top + d.height / 2 - g.top - b.offsetTop - b.offsetHeight / 2 + 'px') }) } // every icon comes out of the dock
  return {
    on(yes) { clearInterval(timer); const id = yes ? ++run : (run = 0); if (!yes) return; at = -1; from()
      if (!laptop()) { say(0); timer = setInterval(() => held || calm.matches || say((at + 1) % N), 2400); return }
      arch ??= Arch(); let last = performance.now(); (function go(n) { if (run !== id || !laptop()) return; arch.frame(Math.min(.05, (n - last) / 1000)); last = n; requestAnimationFrame(go) })(last) },
    clear() { all.forEach((b) => b.removeAttribute('style')); from() }, from,
  }
})()

// ---------- questions: one is always open ----------
$('#ask').addEventListener('click', (e) => { const b = e.target.closest('.q button'); if (!b) return; $$('.q').forEach((q) => { const on = q.contains(b); q.classList.toggle('on', on); q.querySelector('button').setAttribute('aria-expanded', on) }) })

// ---------- joining ----------
$('.thanks video').src = thanksFilm
let promise = $('#why').textContent, joined = false
function why(s) { join.classList.toggle('wrong', !!s); $('#why').textContent = s ?? promise; $('#mail').setAttribute('aria-invalid', !!s) }
$('#mail').addEventListener('input', () => join.classList.contains('wrong') && why())
join.onsubmit = async (e) => {
  e.preventDefault(); if (joined || join.classList.contains('saves')) return; const m = $('#mail'); why(); if (m.value.trim()) join.classList.add('saves')
  const r = await joinList(m.value); if (r.wrong) { join.classList.remove('saves', 'wrong'); join.offsetWidth; why(r.wrong); return m.focus({ preventScroll: true }) }
  joined = true; promise = r.next ?? promise; why(); join.classList.add('thanked'); $('#end').textContent = r.said; camera(); const v = $('.thanks video'); v.currentTime = 0; if (!small.matches) return v.play().catch(() => {})
  m.blur(); const home = () => scrollTo(0, Math.ceil(LAST * step())); home(); setTimeout(home, 380); setTimeout(() => v.play().catch(() => {}), 620) // a phone's keyboard pushes the page up. First it goes back, then they sign
}

// The page is the laptop. The desk is for posts, and only opens on our own computers
const HERE = /^(127\.0\.0\.1|localhost)$/.test(location.hostname)
if (HERE) body.insertAdjacentHTML('beforeend', '<div class="pick" role="group" aria-label="Two designs"><button data-go="desk"><b>1</b>The desk</button><button data-go="laptop"><b>2</b>The laptop</button></div>')
function go(v) { if (v !== 'desk' || !HERE) v = 'laptop'; body.classList.toggle('small', small.matches); if (small.matches) v = 'laptop'; const keep = Math.max(0, now); for (const k in frames) frames[k].remove(); frames = {}; ready = new Set(); playing = ''; body.dataset.view = v; APPS.clear(); if (HERE) history.replaceState(null, '', '#' + v); $$('[data-go]').forEach((b) => { b.classList.toggle('on', b.dataset.go === v); b.setAttribute('aria-pressed', b.dataset.go === v) }); part(keep, true); if (!PART[keep][1]) load('messages') }
const to = (i) => scrollTo({ top: i * step(), behavior: calm.matches ? 'auto' : 'smooth' }), look = () => part(Math.max(0, Math.min(LAST, Math.round(scrollY / step()))))
const menu = (yes) => { $('.top').classList.toggle('open', yes); $('.menu').setAttribute('aria-expanded', yes) }; $('.menu').addEventListener('click', () => menu(!$('.top').classList.contains('open'))); addEventListener('keydown', (e) => e.key === 'Escape' && menu(false)); document.addEventListener('click', (e) => e.target.closest('.menu') || menu(false)); small.addEventListener('change', () => { go(location.hash.slice(1)); look() })
new ResizeObserver(() => body.style.setProperty('--foot', $('#foot').offsetHeight + 'px')).observe($('#foot'))
addEventListener('scroll', look, { passive: true }); addEventListener('resize', () => { camera(); APPS.from(); look() }); document.fonts.ready.then(camera)
document.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'), b = e.target.closest('[data-to]'); if (g) go(g.dataset.go); if (b) { e.preventDefault(); to(+b.dataset.to) } })
history.scrollRestoration = 'manual'; go(location.hash.slice(1)); look()

// Privacy opens as a window over the page. Its words live in one place, the page /privacy
const priv = document.createElement('dialog'); priv.id = 'privacy'; priv.setAttribute('aria-label', 'Privacy'); body.append(priv)
$('footer a[href="/privacy"]').onclick = async (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault()
  if (!priv.firstChild) { const got = await fetch('/privacy').then((r) => r.text()).catch(() => ''), card = new DOMParser().parseFromString(got, 'text/html').querySelector('.priv'); if (!card) return void (location.href = '/privacy')
    const x = Object.assign(document.createElement('button'), { className: 'x', ariaLabel: 'Close', innerHTML: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>' }); x.onclick = () => priv.close(); card.append(x); card.tabIndex = -1; card.autofocus = true; priv.append(card) }
  priv.showModal()
}
priv.onclick = (e) => { if (e.target === priv) priv.close() }

// The film comes out of the laptop and fills the window. Close it and you're back where you were. Its page is /demo
const cinema = Object.assign(document.createElement('dialog'), { id: 'film', ariaLabel: 'The film' }); body.append(cinema); let film, got
const bring = () => got ??= fetch('/demo').then((r) => r.text()).then((t) => { cinema.append(new DOMParser().parseFromString(t, 'text/html').querySelector('.film')); film = window.film(cinema.firstChild, { leave: () => cinema.requestClose?.() ?? shut() }) }).catch(() => { got = undefined })
const laptopScreen = () => { const r = (small.matches ? $('.mac') : $('#screen')).getBoundingClientRect(), W = innerWidth, H = innerHeight, k = Math.max(r.width / W, r.height / H), seen = r.top < H && r.width; if (!seen) return { transform: 'scale(.94)', clipPath: 'inset(0 round 24px)', opacity: 0 }
  return { transform: `translate(${r.left + r.width / 2 - W / 2}px, ${r.top + r.height / 2 - H / 2}px) scale(${k})`, clipPath: `inset(${(H - r.height / k) / 2}px ${(W - r.width / k) / 2}px round 22px)`, opacity: 1 } }
const grow = (back) => { const small = laptopScreen(), full = { transform: 'none', clipPath: 'inset(0 round 0px)', opacity: 1 }; return cinema.firstChild.animate(back ? [full, small] : [small, full], { duration: calm.matches ? 1 : back ? 420 : 640, easing: 'cubic-bezier(.3, .7, .1, 1)', fill: back ? 'forwards' : 'none' }) }
async function shut() { if (!cinema.classList.contains('open')) return; cinema.classList.remove('open'); film.stop(); const a = grow(true); await a.finished; cinema.close(); a.cancel() }
cinema.addEventListener('cancel', (e) => { if (e.target === cinema) { e.preventDefault(); shut() } })
$$('[data-film]').forEach((b) => { b.addEventListener('pointerenter', () => bring().then(() => film?.ready())); b.addEventListener('click', async (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (!film) await bring(); if (!film) return void (location.href = '/demo'); cinema.showModal(); cinema.classList.add('open'); film.play(); grow() }) })
setTimeout(bring, 4000)
