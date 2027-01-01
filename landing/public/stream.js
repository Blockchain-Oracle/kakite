// Brings the film in pieces of about 4 seconds from Cloudflare, close to wherever somebody is, in the size their line can carry.
// The first pieces are there before you press. film.sh makes them. If they can't be reached, the whole film comes from our own server.
window.stream = (reel) => {
  const { film, from, player, print } = reel.dataset
  const READY = 10, AHEAD = 60 // seconds that are kept ready: before you press, and while it plays
  // The size it starts in. How long the player took says how good the line is. From the second piece on it's whatever the line can carry.
  const begins = () => { const took = performance.getEntriesByName(`${from}/${player}`)[0]?.duration ?? 0; return saves || took > 5000 ? 270 : took > 2000 ? 360 : 540 }
  const PATIENCE = 25_000, SMALL_SCREEN = 1700 // a bad line needs long for the player, and the whole film would be far worse for it
  const list = `${from}${film.slice(film.lastIndexOf('/'))}/film.m3u8`
  const saves = navigator.connection?.saveData, canByItself = /^Apple/.test(navigator.vendor) && reel.canPlayType('application/vnd.apple.mpegurl')
  let hls, got, whole = false, mended = 0, started; const first = new Promise((ok) => { started = ok })

  function bringWhole() {
    if (whole) return; whole = true
    const at = reel.currentTime, plays = !reel.paused; hls?.destroy(); hls = undefined
    reel.src = film + (Math.max(innerWidth, innerHeight) * devicePixelRatio < SMALL_SCREEN || saves ? '-small.mp4' : '.mp4')
    if (at) reel.currentTime = at
    if (plays) reel.play().catch(() => {})
    started()
  }
  const bringPlayer = () => window.Hls ? Promise.resolve() : new Promise((ok, no) => {
    const script = Object.assign(document.createElement('script'), { src: `${from}/${player}`, integrity: print, crossOrigin: 'anonymous', onload: ok, onerror: no })
    setTimeout(no, PATIENCE); document.head.append(script)
  })
  function bringPieces() {
    // Its worker would need a blob address, which our page doesn't allow scripts from. One film doesn't need it.
    hls = new Hls({ enableWorker: false, capLevelToPlayerSize: true, maxBufferLength: reel.paused ? READY : AHEAD, backBufferLength: 30, manifestLoadPolicy: { default: { maxTimeToFirstByteMs: PATIENCE, maxLoadTimeMs: PATIENCE, timeoutRetry: null, errorRetry: { maxNumRetry: 1, retryDelayMs: 300, maxRetryDelayMs: 300 } } } })
    hls.on(Hls.Events.MANIFEST_PARSED, (_, { levels }) => { hls.startLevel = Math.max(0, levels.findIndex(({ height }) => height === begins())); if (saves) hls.autoLevelCapping = 1 })
    hls.on(Hls.Events.FRAG_BUFFERED, started)
    hls.on(Hls.Events.ERROR, (_, trouble) => {
      if (!trouble.fatal) return
      if (trouble.type === Hls.ErrorTypes.MEDIA_ERROR && performance.now() - mended > 5000) { mended = performance.now(); return hls.recoverMediaError() }
      bringWhole()
    })
    hls.loadSource(list); hls.attachMedia(reel)
  }
  reel.addEventListener('play', () => { if (hls) hls.config.maxBufferLength = AHEAD })

  /** Gets the first pieces. As often as you like, it only happens once. */
  function ready() {
    if (got) return got
    if (canByItself) { reel.addEventListener('error', bringWhole, { once: true }); reel.addEventListener('loadeddata', started, { once: true }); reel.preload = 'auto'; reel.src = list; return got = Promise.resolve() }
    return got = bringPlayer().then(() => Hls.isSupported() ? bringPieces() : bringWhole()).catch(bringWhole)
  }
  return { ready, first, play: () => { const comes = ready(); return reel.src ? reel.play() : comes.then(() => reel.play()) } } // an iPhone only plays when it's asked in the same press
}
