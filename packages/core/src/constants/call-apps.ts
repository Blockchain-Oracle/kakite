// The apps people call in or watch things in, by the name macOS knows them by. Dictation, voice notes and recorders use a microphone too, and nobody's talking to them.
const CALL_APPS = new Set([
  'us.zoom.xos',
  'com.microsoft.teams2',
  'com.microsoft.teams',
  'com.tinyspeck.slackmacgap',
  'com.hnc.Discord',
  'com.apple.FaceTime',
  'com.cisco.webexmeetingsapp',
  'Cisco-Systems.Spark',
  'net.whatsapp.WhatsApp',
  'ru.keepcoder.Telegram',
  'org.telegram.desktop',
  'org.whispersystems.signal-desktop',
  'com.facebook.archon',
  'com.logmein.GoToMeeting',
  'com.ringcentral.glip',
  // A call in a browser tab.
  'com.apple.Safari',
  'com.google.Chrome',
  'com.google.Chrome.beta',
  'com.google.Chrome.canary',
  'org.chromium.Chromium',
  'com.microsoft.edgemac',
  'com.brave.Browser',
  'company.thebrowser.Browser',
  'company.thebrowser.dia',
  'com.vivaldi.Vivaldi',
  'com.operasoftware.Opera',
  'org.mozilla.firefox',
  'app.zen-browser.zen',
])

/** Some leave the microphone to a part of macOS. */
const SPEAKS_FOR: Record<string, string> = { 'com.apple.avconferenced': 'com.apple.FaceTime', 'com.apple.WebKit.GPU': 'com.apple.Safari' }

/** The first of these somebody could be in a call with. A meeting that was installed as its own app counts as its browser. */
export function callAppIn(apps: readonly string[]): string | undefined {
  for (const app of apps) {
    const name = SPEAKS_FOR[app] ?? app
    if (CALL_APPS.has(name)) return name
    const [browser, ...rest] = name.split('.app.')
    if (rest.length > 0 && browser && CALL_APPS.has(browser)) return name
  }
  return undefined
}

/** What people watch things in, besides a browser and the apps they talk in: a voice message is something to caption too. */
const PLAYERS = new Set(['com.apple.QuickTimePlayerX', 'org.videolan.vlc', 'com.colliderli.iina', 'com.apple.TV', 'com.apple.podcasts', 'com.apple.Photos', 'com.apple.MobileSMS'])

/** Whether the app in front is one of those, and is what's playing. */
export const isWatchedIn = (front: string, playing: readonly string[]) => playing.some((app) => (SPEAKS_FOR[app] ?? app) === front) && (PLAYERS.has(front) || callAppIn([front]) !== undefined)
