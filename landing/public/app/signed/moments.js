const top_only = (app) => { photos(); document.querySelectorAll('.win').forEach((w) => w.style.setProperty('--z', 1)); front(app) } // this app in front, whatever was there before
let ends_ // on a phone the letter stays at its last lines while the window lifts
const MOMENT = {
  async voice(S) { fresh(); top_only('whatsapp'); await S(1300); press('mom'); await S(300); await ends(S); await S(3600) },
  async letter(S) { fresh(); top_only('gmail'); if (document.documentElement.dataset.view === 'phone') ends_ ??= new ResizeObserver(() => $('.mail').scrollTop = 9999), ends_.observe($('.mail')), $('.mail').scrollTop = 9999; await S(1100); await lastTwo(S); await kbd(S, '⌥', 'Space'); key(); await S(400); await ends(S); await S(3600) },
}
// the page round this one calls these two
Object.assign(window, { hush: () => { story++; fresh() }, moment: async (k) => { const S = tale(); telling = true; for (;;) await MOMENT[k](S) } })
