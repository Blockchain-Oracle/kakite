// Home on the web, as step 4 made it, so that steps 8 and 9 don't look as if Home were empty. The numbers here are step 4's own
const HOME = (() => {
  const F = (p) => window.FILES?.[p] ?? p, q = (s) => document.querySelector(s), page = q('.kpage'), paper = q('.kpage .paper'), stage = q('#stage'), X = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>', ico = (n) => `<i class="ico" style="--ico:url(${F(`/app/a/i-${n}.svg`)})"></i>`
  const HAND = '<svg viewBox="0 0 24 24"><path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>'
  const FLOWERS = `<svg viewBox="0 0 340 440" aria-hidden="true"><g class="flowers">${[[86, 84, 1.1, '#c2325f', '#5c1530'], [246, 66, .95, '#e9a23b', '#6b3b0c'], [170, 152, 1.25, '#6d4aa8', '#f2d06b'], [284, 176, .8, '#c2325f', '#5c1530'], [54, 208, .82, '#e9a23b', '#6b3b0c']].map(([x, y, s, c, m]) => `<g><path d="M${x} ${y}C${x + (170 - x) * .2} ${y + 110} 170 270 170 318" fill="none" stroke="#2f6b4f" stroke-width="5" stroke-linecap="round"/><g transform="translate(${x} ${y}) scale(${s})">${[0, 60, 120, 180, 240, 300].map((r) => `<ellipse rx="19" ry="34" cy="-30" fill="${c}" transform="rotate(${r})"/>`).join('')}<circle r="13" fill="${m}"/></g></g>`).join('')}</g><text x="170" y="372" text-anchor="middle">Happy birthday,</text></svg>`
  page.insertAdjacentHTML('afterbegin', `<button class="h-fold" aria-label="Fold the sidebar" data-tells="It folds, as in step 4."><svg viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="3" rx="3"/><path d="M9 3v18"/></svg></button><aside class="h-get"><p>On this Mac I can write in all your apps.</p><button data-tells="Opens the download. That’s step 17.">Get Kakite</button><button class="no" aria-label="Not now">${X}</button></aside>`)
  page.insertAdjacentHTML('beforeend', `<div class="h-tray">
    <button class="h-card h-left h-mom doing" aria-label="Mom’s card, being made" data-tells="It comes up, and the paper in front goes down. That’s step 4.">${FLOWERS}</button><span class="h-name h-left" hidden>Mom’s card</span><span class="h-doing h-left">Making Mom’s card<button aria-label="Stop" data-tells="It stops making the card. That’s step 4.">${X}</button></span>
    <button class="h-card h-right h-leaf" aria-label="Saturday, dinner with Daniel" data-tells="It comes up, and the paper in front goes down. That’s step 4."><header>Saturday</header><b>2</b><small>January</small></button>
    <button class="h-card h-right h-was" aria-label="The letter from Harbor Garages" data-do="letter" hidden><span>Hello,<br><br>Once a year we look at what every garage costs us.</span></button><span class="h-name h-right">Dinner with Daniel</span>
    <button class="h-yes" data-tells="Sam’s letter and Maya’s message come up, one behind the other. That’s step 4."><i>S</i><i style="background-image:url(${F('/app/a/p-maya.jpg')})"></i>Two things need your yes</button></div>
    <div class="h-blank away"><div class="h-ask" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-label="Sign or type anything" data-empty="Sign or type anything"></div><div class="h-acts"><button class="main" data-do="ready">${HAND}Sign</button><button data-do="plus">${ico('plus')}Add a file or a tab</button></div></div>`)
  const tray = q('.h-tray'), blank = q('.h-blank'), mom = q('.h-mom'), making = q('.h-doing'), names = page.querySelectorAll('.h-name'); let front = 'paper', timer
  ;[...page.querySelectorAll('nav button')].forEach((b, i) => { if (i) b.dataset.tells = ['', 'Talk is step 12.', 'Library is step 15.', 'Apps is step 6.', 'You is step 5.'][i]; else b.dataset.do = 'home' })
  page.addEventListener('click', (e) => { const b = e.target.closest('[data-tells]'); if (b) Object.assign(q('#hint'), { textContent: b.dataset.tells }).style.color = '#fff'; if (e.target.closest('.h-get .no')) q('.h-get').hidden = true })
  // where the paper in front lies: as far up as there's room, and the tray takes a good half of what's left
  const side = (h, H) => Math.round(Math.max(58, Math.min(185, (H - 44 - h) * .52))), most = (H) => H - 44 - 90
  function spot(h, H) { h = Math.min(h, most(H)); return 44 + Math.max(0, (H - Math.max(66, side(h, H)) - 32 - 44 - h) * .45) }
  function lay(h, H, head, sunk) { // h: how tall the letter is. Tells the tray how far it comes up, and puts the sheet that isn't in front away
    const W = stage.clientWidth - 236, w = Math.min(W > 900 ? 717 : 640, W - 48); blank.style.setProperty('--mh', Math.max(210, Math.min(300, H - 200)) + 'px'); Object.assign(blank.style, { width: w + 'px', left: 236 + (W - w) / 2 + 'px' })
    const on = front === 'blank', tall = on ? blank.offsetHeight : Math.min(h, most(H)), low = side(tall, H); blank.style.top = (on ? Math.max(head, spot(tall, H)) : H + 24) + 'px'; blank.classList.toggle('away', !on); blank.inert = !on; paper.classList.toggle('away', on); paper.inert = on; if (on) paper.style.top = H + 24 + 'px'
    tray.style.setProperty('--side', low + 'px'); tray.classList.toggle('sunk', sunk); tray.inert = sunk; tray.classList.toggle('tight', !on && H - low - 58 < spot(tall, H) + tall + 4)
  }
  function made(yes) { mom.classList.toggle('doing', !yes); making.hidden = yes; names[0].hidden = !yes; mom.setAttribute('aria-label', yes ? 'Mom’s card' : 'Mom’s card, being made') }
  return {
    lay, spot, most, blank, get front() { return front },
    to(f) { front = f; q('.h-menu')?.remove() },
    had(yes) { q('.h-was').hidden = !yes; q('.h-leaf').hidden = yes; names[1].textContent = yes ? 'From Harbor Garages' : 'Dinner with Daniel' }, // what was in front lies in the tray after that
    fresh() { clearTimeout(timer); made(false); timer = setTimeout(() => made(true), 22000); q('.h-ask').textContent = ''; this.had(false); page.classList.add('quick'); requestAnimationFrame(() => requestAnimationFrame(() => page.classList.remove('quick'))) },
    menu(b) { if (q('.h-menu')) return q('.h-menu').remove(); b.insertAdjacentHTML('afterend', `<div class="h-menu"><button data-do="file">${ico('file-text')}A letter or a picture</button><button data-do="tabshare">${ico('monitor')}A tab you share</button></div>`); q('.h-menu').style.left = b.offsetLeft + 'px'; q('.h-menu button').focus() },
  }
})()
