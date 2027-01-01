// Which sound is a meeting or a phone call. Two facts say it: the app plays, and it listens, both at once and for a while. So every app can be one, also one nobody has heard of.
// The lists only say how soon Kakite asks. Where people meet it's at once. Where they talk to a machine, dictation, an assistant, a recorder, it never comes up by itself and only stands in the menu.
// It's all known on the Mac already: no model is asked, and nothing is listened to.

/** Told apart by the name the Mac has for them, never the one people see. */
const PEOPLE_MEET = [
  'us.zoom.xos',
  'com.apple.FaceTime',
  'com.apple.mobilephone',
  'com.microsoft.teams',
  'com.microsoft.teams2',
  'Cisco-Systems.Spark',
  'com.webex.meetingmanager',
  'com.cisco.webexmeetingsapp',
  'com.tinyspeck.slackmacgap',
  'com.hnc.Discord',
  'com.hnc.DiscordPTB',
  'com.hnc.DiscordCanary',
  'net.whatsapp.WhatsApp',
  'org.whispersystems.signal-desktop',
  'ru.keepcoder.Telegram',
  'org.telegram.desktop',
  'com.tdesktop.Telegram',
  'com.viber.osx',
  'com.tencent.xinWeChat',
  'com.tencent.meeting',
  'jp.naver.line.mac',
  'com.kakao.KakaoTalkMac',
  'im.riot.app',
  'com.larksuite.larkApp',
  'com.electron.lark',
  'com.alibaba.DingTalkMac',
  'com.ringcentral.glip',
  'com.electron.dialpad',
  'org.jitsi.jitsi-meet',
  'io.aircall.phone',
  'Mattermost.Desktop',
  'com.nextcloud.talk.mac',
  'com.gather.Gather',
  'inc.wonder.roam',
  'app.tuple.app',
].map((id) => id.toLowerCase())
/** Google Meet, installed as an app of its own. These letters are the same in every browser that can do that. */
const MEET_AS_AN_APP = /\.app\.kjgfgldnnfoeklkmfkjfagphfepbbdan$/
const isIn = (list: readonly string[], id: string) => {
  const its = id.toLowerCase()
  return list.some((one) => its === one || its.startsWith(`${one}.`))
}
const isWherePeopleMeet = (id: string) => isIn(PEOPLE_MEET, id) || MEET_AS_AN_APP.test(id.toLowerCase())
/** Somebody talks to a machine there, or records something. It listens and plays at once, and nobody is on the other side. Seen on Macs and in other projects: context/research/spotting-calls.md, 4. */
const TALKS_TO_A_MACHINE = [
  // Dictation
  'com.electron.wispr-flow',
  'com.superduper.superwhisper',
  'now.typeless.desktop',
  'com.electron.aqua-voice',
  'com.seewillow.WillowMac',
  'com.goodsnooze.MacWhisper',
  'com.prakashjoshipax.VoiceInk',
  'com.pais.handy',
  'app.spokenly',
  'com.FluidApp.app',
  'com.typewhisper.mac',
  'com.macparakeet.MacParakeet',
  'com.gizmolabs.openwhispr',
  'anomaly.hex',
  'com.kitlangton.hex2',
  'com.apple.inputmethod.ironwood',
  // Assistants
  'com.openai.codex',
  'com.openai.chat',
  'com.anthropic.claudefordesktop',
  'com.google.GeminiMacOS',
  'com.google.antigravity',
  'inc.synth.Onit',
  'com.raycast.macos',
  'com.apple.Siri',
  'com.apple.campo',
  'com.apple.corespeechd',
  'com.apple.CoreSpeech',
  'com.apple.assistantd',
  // Recorders, and what sits in between
  'com.obsproject.obs-studio',
  'com.loom.desktop',
  'com.timpler.screenstudio',
  'so.cap.desktop',
  'pl.maketheweb.cleanshotx',
  'com.TechSmith.Snagit',
  'com.wulkano.kap',
  'com.descript.beachcube',
  'tv.tella.Tella',
  'com.apple.QuickTimePlayerX',
  'com.apple.VoiceMemos',
  'com.apple.screencaptureui',
  'ai.krisp.krispMac',
  'com.rogueamoeba.Loopback',
  'com.rogueamoeba.audiohijack',
  'com.rogueamoeba.soundsource',
  'com.elgato.WaveLink',
  'com.reincubate.macos.cam',
  // Music studios, and code editors with a voice
  'com.apple.garageband10',
  'com.apple.logic10',
  'com.ableton.live',
  'com.cockos.reaper',
  'org.audacityteam.audacity',
  'com.microsoft.VSCode',
  'com.todesktop.230313mzl4w4u92',
  'dev.zed.Zed',
  'dev.warp.Warp-Stable',
  'com.exafunction.windsurf',
  // Emulators
  'com.google.android.studio',
  'com.bluestacks.BlueStacks',
  'com.utmapp.UTM',
].map((id) => id.toLowerCase())

export type Place = { name: string; /** Its picture, where we have one. */ logo?: string }
/** A page with a call in it. `path`: only this part of the site is one. The host is always the whole host, never a word somewhere in an address. */
type CallSite = Place & {
  host: RegExp
  path?: RegExp
  /** They write there too, and leave it open all day. So it counts only when it's in front as the sound begins. */
  isForChats?: boolean
}
const MEET: Place = { name: 'Google Meet', logo: 'googlemeet' },
  CODE = '[a-z]{3}-[a-z]{4}-[a-z]{3}'
const CALL_SITES: CallSite[] = [
  // Since autumn 2026 a call is under /meet/ too.
  { ...MEET, host: /^meet\.google\.com$/, path: new RegExp(`^/(?:meet/)?${CODE}/?$`) },
  // /j/ only opens the app.
  { name: 'Zoom', logo: 'zoom', host: /(?:^|\.)zoom(?:gov)?\.(?:us|com)$/, path: /^\/wc\/(?:join\/)?\d+/ },
  {
    name: 'Teams',
    logo: 'microsoft_teams',
    host: /^teams\.(?:microsoft\.com|live\.com|cloud\.microsoft)$/,
    isForChats: true,
  },
  { name: 'Webex', host: /\.webex\.com$/, path: /^\/(?:.*\/)?(?:meet|wbxmjs|webappng)\// },
  { name: 'Slack', logo: 'slack', host: /^app\.slack\.com$/, path: /^\/huddle\// },
  { name: 'Slack', logo: 'slack', host: /^app\.slack\.com$/, path: /^\/client\//, isForChats: true },
  {
    name: 'Discord',
    logo: 'discord',
    host: /^(?:(?:ptb|canary)\.)?discord\.com$/,
    path: /^\/channels\/[^/]+\/[^/]+/,
    isForChats: true,
  },
  { name: 'WhatsApp', host: /^web\.whatsapp\.com$/, isForChats: true },
  { name: 'Messenger', host: /^(?:www\.)?(?:messenger|facebook)\.com$/, path: /^\/(?:groupcall|videocall|call)\// },
  {
    name: 'Jitsi Meet',
    host: /^meet\.jit\.si$/,
    path: /^\/(?!(?:static|libs|sounds|images|css|fonts|js|welcome|http-bind)(?:\/|$))[^/.]+$/,
  },
  {
    name: 'Whereby',
    host: /(?:^|\.)whereby\.com$/,
    path: /^\/(?!(?:user|login|signup|information|pricing|org|embed|blog|about|careers|features|download|support|help|legal|privacy|terms|contact|product|enterprise|dashboard|account)(?:\/|$))[^/]+/,
  },
  { name: 'FaceTime', host: /^facetime\.apple\.com$/, path: /^\/join/ },
  { name: 'Cal Video', host: /^(?:app\.)?cal\.com$/, path: /^\/video\// },
]
/** For a window that doesn't say its address. "Meet" alone is also the page after a call, so the code has to be there. */
const MEET_TITLE = new RegExp(`^(?:Meet [-–—] )?${CODE}$`)

/** What's open in one window of a browser. */
export type OpenPage = { address?: string | undefined; title: string; isInFront?: boolean }
export function callAt({ address, title, isInFront }: OpenPage): Place | undefined {
  if (!address) return MEET_TITLE.test(title) ? MEET : undefined
  let url: URL
  try {
    url = new URL(address)
  } catch {
    return
  }
  if (url.protocol !== 'https:') return
  const its = CALL_SITES.find(
    ({ host, path, isForChats }) =>
      host.test(url.hostname) && (path?.test(url.pathname) ?? true) && (isInFront || !isForChats),
  )
  return its && { name: its.name, ...(its.logo && { logo: its.logo }) }
}

type SoundOf = {
  id: string
  hears: boolean
  plays: boolean
  /** It keeps the Mac awake for a call. Whoever joins muted may never use the microphone. */
  isConnected?: boolean
  /** For a browser. */
  pages?: OpenPage[]
}
/** How long it has to play and listen before it counts. Somebody who only says one sentence to an app isn't in a call. */
export const COUNTS_AFTER_MS = { sure: 2_000, unknown: 10_000 }
/** `call`: it is one, and `where` is the page it's in. `unknown`: it looks like one, so it takes longer. `machine`: only they know, so it stands in the menu and never comes by itself. */
export type Sure = { is: 'call'; in?: Place } | { is: 'unknown' | 'machine' | 'no' }
export function isItACall({ id, hears, plays, isConnected, pages = [] }: SoundOf, known: { id: string }[] = []): Sure {
  // A voice message is spoken in the same apps. It only hears, and a video only plays.
  if (!plays || !(hears || isConnected)) return { is: 'no' }
  if (isWherePeopleMeet(id)) return { is: 'call' }
  for (const page of pages) {
    const place = callAt(page)
    if (place) return { is: 'call', in: place }
  }
  if (known.some((one) => one.id === id)) return { is: 'call' }
  // A page of ours can be connected and not listen. Then it's a call only where people meet.
  return { is: hears && !isIn(TALKS_TO_A_MACHINE, id) ? 'unknown' : 'machine' }
}
