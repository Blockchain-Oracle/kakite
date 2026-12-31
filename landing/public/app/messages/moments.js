const MOMENT = {
  async write(S) { fresh(); await S(900); key(); await S(1200); await sign('home'); await S(1700); await sign('send'); await until(S, () => !going && !card); await S(3800) },
  async both(S) { fresh(); $('.compose').hidden = true; front('gmail'); await S(700); camera = true; cam.rest(); shape('small'); await S(500); answerTo(MAIL[2]); await S(2300); await sign('both'); await S(900); open_(true); await S(3400); open_(false); await sign('send'); await until(S, () => !card); await S(3400) },
}
// the page round this one calls these two
Object.assign(window, { hush: () => { story++; fresh() }, moment: async (k) => { const S = tale(); for (;;) await MOMENT[k](S) } })
