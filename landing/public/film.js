// The film, wherever it stands: before, playing, after. The black box glides into the film's own first box when you press,
// and out of its last one when it ends, so there's no cut between the page and the film.
window.film = (el, { leave } = {}) => {
  const $ = (s) => el.querySelector(s), reel = $('.reel'), ask = $('.ask'), list = $('.list'), ghost = $('.ghost'), when = $('.when'), mail = $('.line input'), said = $('#said'), h1 = $('h1')
  const flow = window.stream(reel), calm = matchMedia('(prefers-reduced-motion: reduce)'), turn = +reel.dataset.turn, clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, promise = said.textContent
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, calm.matches ? 0 : ms)); let at = '', run = 0, hush = 0

  const last = $('.now video'), bringLast = () => { last.poster ||= last.dataset.poster } // the picture after the film, as soon as the film leaves room for it
  flow.enough.then(bringLast)

  // ---------- which of the three ----------
  function go(to) {
    at = el.dataset.at = to; ask.inert = to !== 'before'; $('.end').inert = to !== 'after'; $('.bar').inert = to !== 'playing'; if (to === 'after') bringLast()
    for (const [name, on] of [['.then', to === 'before'], ['.now', to === 'after']]) { const v = $(`${name} video`); if (!on) { v.pause(); continue } if (!calm.matches) (on && name === '.then' ? Promise.race([flow.enough, sleep(20_000)]) : Promise.resolve()).then(() => { if (at !== to) return; v.src ||= v.dataset.src; v.play().catch(() => {}) }) } // the film goes before the picture behind the box: both at once, and a slow line runs dry
  }
  function wake() { clearTimeout(hush); el.classList.remove('quiet'); hush = setTimeout(() => el.classList.toggle('quiet', at === 'playing' && !reel.paused && !$('.bar :focus-visible')), 2200) }

  // ---------- the box between the page and the film ----------
  const place = (n) => { const e = el.getBoundingClientRect(), b = n.getBoundingClientRect(), k = e.width / el.offsetWidth || 1; return { left: (b.left - e.left) / k, top: (b.top - e.top) / k, width: b.width / k, height: b.height / k } }
  const inFilm = (x, y, w, h) => { const W = el.offsetWidth, H = el.offsetHeight, k = Math.min(W / 1920, H / 1080); return { left: W / 2 + (x - 960 - w / 2) * k, top: H / 2 + (y - 540 - h / 2) * k, width: w * k, height: h * k } }
  const px = (r, radius) => ({ ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v + 'px'])), borderRadius: radius + 'px' })
  async function glide(a, b, ms) { if (calm.matches) return; ghost.style.visibility = 'visible'; await ghost.animate([px(...a), px(...b)], { duration: ms, easing: 'cubic-bezier(.3, .7, .1, 1)', fill: 'forwards' }).finished }
  const curve = (n) => parseFloat(getComputedStyle(n).borderRadius)

  // ---------- playing ----------
  async function play() {
    const id = ++run, from = at === 'before' && [place(ask), curve(ask)]
    if (reel.currentTime) reel.currentTime = 0
    const starts = flow.play(); reel.style.opacity = from ? 0 : ''; go('playing'); wake(); loads(); starts.catch(() => { if (id === run && reel.error) { reel.removeAttribute('src'); go('before') } })
    if (from) { glide(from, [inFilm(960, 500, 250, 146), 24 * el.offsetWidth / 1920], 620).then(() => ghost.animate({ opacity: [1, 0] }, 180).finished).then(() => ghost.style.visibility = 'hidden').catch(() => {}); await sleep(560); if (id === run) { reel.style.opacity = ''; if (!calm.matches) reel.animate({ opacity: [0, 1] }, 260) } }
    $('.play').focus({ preventScroll: true, focusVisible: false })
  }
  async function after(jump) {
    const id = ++run; if (at === 'after') return; const played = at === 'playing' && !jump, a = [inFilm(960, 684, 526, 124), 24 * el.offsetWidth / 1920]; reel.pause(); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); if (reel.webkitDisplayingFullscreen) reel.webkitExitFullscreen()
    reel.style.opacity = played ? 1 : ''; go('after'); el.classList.remove('quiet')
    if (played) { list.style.visibility = 'hidden'; $('.then-what').style.opacity = 0; reel.animate({ opacity: [1, 0] }, 900).finished.then(() => id === run && (reel.style.opacity = '')); await sleep(260); await glide(a, [place(list), curve(list)], 720); list.style.visibility = ''; ghost.style.visibility = 'hidden'; $('.then-what').style.opacity = ''; if (!calm.matches) for (const n of [...list.children, $('.then-what')]) n.animate({ opacity: [0, 1] }, 260) }
    if (id === run && matchMedia('(hover: hover)').matches) mail.focus({ preventScroll: true }) // on a phone the keyboard would hide her mother
  }
  // ---------- waiting for the line ----------
  let soon = 0; const loads = () => { clearTimeout(soon); soon = setTimeout(() => el.classList.toggle('loads', at === 'playing' && !reel.paused && reel.readyState < 3), 700) }, runs = () => { clearTimeout(soon); el.classList.remove('loads') }
  reel.addEventListener('waiting', loads); for (const e of ['playing', 'pause', 'ended']) reel.addEventListener(e, runs)
  const toggle = () => reel.paused ? reel.play().catch(() => {}) : reel.pause()
  $('.watch').onclick = $('.again').onclick = play; $('.join').onclick = () => after(true); $('.play').onclick = toggle
  reel.addEventListener('ended', () => after()); for (const e of ['play', 'pause']) reel.addEventListener(e, () => { el.classList.toggle('paused', reel.paused); $('.play').setAttribute('aria-label', reel.paused ? 'Play' : 'Pause'); wake() })
  reel.addEventListener('loadedmetadata', () => { when.max = reel.duration; when.style.setProperty('--turn', turn / reel.duration * 100 + '%') })
  const show = () => { when.style.setProperty('--gone', when.value / when.max * 100 + '%'); $('time').textContent = clock(+when.value); when.setAttribute('aria-valuetext', `${clock(+when.value)} of ${clock(+when.max)}`) }
  reel.addEventListener('timeupdate', () => { if (when.matches(':active')) return; when.value = reel.currentTime; show() }); when.oninput = () => { reel.currentTime = Math.min(+when.value, when.max - .3); show(); wake() }; show()
  $('.sound').onclick = () => { reel.muted = !reel.muted; el.classList.toggle('mute', reel.muted); $('.sound').setAttribute('aria-label', reel.muted ? 'Sound on' : 'Sound off') }
  $('.full').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); else reel.webkitEnterFullscreen?.() } // an iPhone has only its own player
  let touched = false; reel.onpointerdown = (e) => { touched = e.pointerType !== 'mouse' && el.classList.contains('quiet') }; reel.onclick = () => { if (!touched) toggle(); wake() }; el.addEventListener('pointermove', wake)
  el.addEventListener('keydown', (e) => {
    if (at !== 'playing' || e.metaKey || e.ctrlKey || e.altKey) return; wake(); const k = e.key.toLowerCase(), jump = { arrowleft: -5, arrowright: 5 }[k]
    if (jump) { e.preventDefault(); reel.currentTime = Math.max(0, Math.min(reel.duration - .3, reel.currentTime + jump)) } else if (k === 'k' || (k === ' ' && !e.target.closest('button:not(.play)'))) { e.preventDefault(); toggle() } else if (k === 'f') $('.full').click(); else if (k === 'm') $('.sound').click()
  }); el.addEventListener('keyup', (e) => { if (e.key === ' ' && e.target.closest('.play')) e.preventDefault() }) // the button would press itself a second time

  // ---------- the email ----------
  const say = (words, wrong) => { list.classList.toggle('wrong', !!wrong); said.textContent = words; mail.setAttribute('aria-invalid', !!wrong) }
  mail.oninput = () => list.classList.contains('wrong') && say(promise)
  list.onsubmit = async (e) => {
    e.preventDefault(); if (list.matches('.saves, .thanked')) return; say(promise); if (mail.value.trim()) list.classList.add('saves')
    const r = await joinList(mail.value); list.classList.remove('saves', 'wrong'); if (r.wrong) { list.offsetWidth; say(r.wrong, true); return mail.focus({ preventScroll: true }) }
    mail.blur(); say(r.next ?? promise); $('h2').textContent = r.said; list.classList.add('thanked'); const t = $('.thanks'), v = t.firstElementChild; t.hidden = false; v.src = thanksFilm; v.play().catch(() => {})
  }
  // a phone's keyboard covers what stands at the bottom, so the box stands on the keyboard
  const view = window.visualViewport; view?.addEventListener('resize', () => el.style.setProperty('--keys', document.activeElement === mail ? Math.max(0, innerHeight - view.height - view.offsetTop) + 'px' : '0px'))

  // ---------- what somebody asked her mother, typed ----------
  const words = h1.textContent; h1.setAttribute('aria-label', words); h1.innerHTML = words.split(' ').map((w) => `<span class="word" aria-hidden="true">${[...w].map((c) => `<i>${c}</i>`).join('')}</span>`).join(' '); const letters = [...h1.querySelectorAll('i')]
  const type = async () => { if (!calm.matches) await sleep(650); for (const [n, l] of letters.entries()) { letters[n - 1]?.classList.remove('caret'); l.classList.add('on', 'caret'); if (!calm.matches) await sleep(l.nextSibling ? 62 : 150) } }

  if (leave) { const j = $('.join'); j.replaceWith(Object.assign(document.createElement('button'), { className: 'x', ariaLabel: 'Close', onclick: leave, innerHTML: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>' })); $('.logo').onclick = $('.then-what a').onclick = (e) => { e.preventDefault(); leave() }; letters.forEach((l) => l.classList.add('on')) }
  else { flow.ready(); type(); go(location.hash === '#join' ? 'after' : 'before') }
  return { play, ready: flow.ready, stop() { run++; reel.pause(); runs(); go('playing') } }
}
{ const alone = document.querySelector('.alone > .film'); if (alone) window.film(alone) }
