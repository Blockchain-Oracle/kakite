const top_only = (app) => { photos(); document.querySelectorAll('.win').forEach((w) => w.style.setProperty('--z', 1)); front(app) } // this app in front, whatever was there before
const MOMENT = {
  async kinder(S) { fresh('slack'); top_only('slack'); await S(1100); await pull(S, own()); await S(300); await kbd(S, '⌥', 'Space'); key(true); await S(800); sign('shorter'); await quiet(S); await S(2200); sign('kinder'); await S(400); await quiet(S); await S(1700); DO.changed(); await S(4200) },
  async form(S) { fresh('form'); top_only('form'); await S(1200); sign('circle'); await quiet(S); await S(1500); const i = $('.need input', form()); for (const c of 'HX1 4QP') { i.value += c; await S(80) } i.dispatchEvent(new Event('input', { bubbles: true })); await S(4200) },
}
// the page round this one calls these two
Object.assign(window, { hush: () => { stops(); fresh() }, moment: async (k) => { const S = tale(); telling = true; for (;;) await MOMENT[k](S) } })
