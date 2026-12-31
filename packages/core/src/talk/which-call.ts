// Which sound is a call. Many apps hear and play at once without being one: dictation, an assistant, a recorder, an emulator.
// So it's an app made for calls, or a browser with a call open in it. Any other app is one after they've said so themselves.
// It's all known on the Mac already: no model is asked, and nothing is listened to.

/** Told apart by the name the Mac has for them, never the one people see. */
const MADE_FOR_CALLS = [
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
const isMadeForCalls = (id: string) => {
  const its = id.toLowerCase()
  return MADE_FOR_CALLS.some((one) => its === one || its.startsWith(`${one}.`)) || MEET_AS_AN_APP.test(its)
}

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
/** `call`: it is one. `maybe`: only they know, so it's offered where they look for it and never comes by itself. */
export type Sure = { is: 'call'; in?: Place } | { is: 'maybe' } | { is: 'no' }
export function isItACall({ id, hears, plays, isConnected, pages = [] }: SoundOf, known: { id: string }[] = []): Sure {
  // A voice message is spoken in the same apps. It only hears, and a video only plays.
  if (!plays || !(hears || isConnected)) return { is: 'no' }
  if (isMadeForCalls(id)) return { is: 'call' }
  for (const page of pages) {
    const place = callAt(page)
    if (place) return { is: 'call', in: place }
  }
  return known.some((one) => one.id === id) ? { is: 'call' } : { is: 'maybe' }
}
