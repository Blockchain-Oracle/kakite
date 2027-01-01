// Brings the film in pieces of 4 seconds from Cloudflare, close to wherever somebody is, in the size their line can carry.
// A browser that can gets the light one: it looks the same and needs a quarter of the data, so a slow moment of the line doesn't stop it.
// The first pieces are there before you press. film.sh makes them. If they can't be reached, the whole film comes from our own server.
window.stream = (reel) => {
  const { film, from, player, print } = reel.dataset
  const saves = navigator.connection?.saveData, READY = saves ? 10 : 40, AHEAD = 240 // seconds that are kept ready: before you press, and while it plays (all of it, as fast as it comes)
  // The size it starts in. How long the player took says how good the line is. From the second piece on it's whatever the line can carry.
  const begins = () => { const took = performance.getEntriesByName(`${from}/${player}`)[0]?.duration ?? 0; return saves || took > 1500 ? 0 : took > 800 ? 540 : 720 } // 0: the smallest there is. The film opens with a dark title, so nobody sees that
  const ENOUGH = READY * .8 // only when that much is there may the rest of the page use the line, and the picture get bigger on a line that could just carry it
  const PATIENCE = 25_000, SMALL_SCREEN = 1700 // a bad line needs long for the player, and the whole film would be far worse for it
  const place = `${from}${film.slice(film.lastIndexOf('/'))}`, list = `${place}/film.m3u8`, lightList = `${place}-light/film.m3u8`
  const canByItself = /^Apple/.test(navigator.vendor) && reel.canPlayType('application/vnd.apple.mpegurl')
  let hls, got, whole = false, mended = 0, started; const enough = new Promise((ok) => { started = ok })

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
  /** Whether it can show the light film, and fast enough. An old phone would stutter with it. */
  async function canLight() {
    const type = 'video/mp4; codecs="av01.0.08M.10"'; if (!MediaSource.isTypeSupported(type)) return false
    const can = await navigator.mediaCapabilities?.decodingInfo({ type: 'media-source', video: { contentType: type, width: 1920, height: 1080, bitrate: 1_500_000, framerate: 30 } }).catch(() => undefined)
    return !can || (can.supported && can.smooth)
  }
  function bringPieces(list) {
    // Its worker would need a blob address, which our page doesn't allow scripts from. One film doesn't need it.
    hls = new Hls({ enableWorker: false, capLevelToPlayerSize: true, maxBufferLength: reel.paused ? READY : AHEAD, maxBufferSize: 200_000_000, backBufferLength: 30, abrBandWidthFactor: .8, abrBandWidthUpFactor: .35, // it only goes up when the line can carry three times as much, or twice when enough is there
      manifestLoadPolicy: { default: { maxTimeToFirstByteMs: PATIENCE, maxLoadTimeMs: PATIENCE, timeoutRetry: null, errorRetry: { maxNumRetry: 1, retryDelayMs: 300, maxRetryDelayMs: 300 } } } })
    hls.on(Hls.Events.MANIFEST_PARSED, (_, { levels }) => { hls.startLevel = Math.max(0, levels.findIndex(({ height }) => height === begins())); if (saves) hls.autoLevelCapping = 1 })
    hls.on(Hls.Events.FRAG_BUFFERED, () => { const { buffered } = reel, isEnough = buffered.length > 0 && buffered.end(buffered.length - 1) - reel.currentTime >= ENOUGH; hls.config.abrBandWidthUpFactor = isEnough ? .5 : .35; if (isEnough) started() })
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
    if (canByItself) { reel.addEventListener('error', bringWhole, { once: true }); reel.addEventListener('loadeddata', started, { once: true }); setTimeout(started, 3000); /* an iPhone gets nothing before the press */ reel.preload = 'auto'; reel.src = list; return got = Promise.resolve() }
    return got = bringPlayer().then(async () => Hls.isSupported() ? bringPieces(await canLight() ? lightList : list) : bringWhole()).catch(bringWhole)
  }
  return { ready, enough, play: () => { const comes = ready(); return reel.src ? reel.play() : comes.then(() => reel.play()) } } // an iPhone only plays when it's asked in the same press
}
