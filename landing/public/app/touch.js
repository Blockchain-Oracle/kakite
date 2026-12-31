// The same people have the same pictures in every part, and when you touch something it's yours: it plays on again after a quiet while
const PHOTO = { Mom: 'mom', Dad: 'dad', Tola: 'tola', Daniel: 'daniel', Maya: 'maya', Priya: 'priya' }
function photos() { document.querySelectorAll('.win .face').forEach((f) => { const n = f.nextElementSibling, name = (n?.matches('b') ? n : n?.querySelector('b'))?.textContent.trim(); if (PHOTO[name]) { f.style.background = `url(/app/a/p-${PHOTO[name]}.jpg) center / cover`; f.textContent = '' } }) }
let quietly; for (const e of ['pointerdown', 'keydown']) addEventListener(e, (x) => { if (!x.isTrusted) return; clearTimeout(quietly); quietly = setTimeout(() => parent.replay?.(window), 20000) }, true)
