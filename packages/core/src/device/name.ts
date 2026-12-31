const BROWSERS: [RegExp, string][] = [
  [/Kakite\//, 'Kakite'],
  [/Edg/, 'Edge'],
  [/OPR/, 'Opera'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari'],
]
type Device = { looks: RegExp; name: string; kind: 'phone' | 'computer'; /** Behind "Chrome on". */ on: string }
const DEVICES: Device[] = [
  { looks: /iPhone/, name: 'iPhone', kind: 'phone', on: 'an iPhone' },
  { looks: /iPad/, name: 'iPad', kind: 'phone', on: 'an iPad' },
  { looks: /Android/, name: 'Android phone', kind: 'phone', on: 'an Android phone' },
  { looks: /Windows/, name: 'Windows computer', kind: 'computer', on: 'Windows' },
  { looks: /Mac OS/, name: 'Mac', kind: 'computer', on: 'a Mac' },
  { looks: /CrOS/, name: 'Chromebook', kind: 'computer', on: 'a Chromebook' },
  { looks: /Linux/, name: 'Linux computer', kind: 'computer', on: 'Linux' },
]
const deviceOf = (line: string) => DEVICES.find(({ looks }) => looks.test(line))

/** "Chrome on a Mac", from the long line a browser says about itself. */
export function deviceName(line: string) {
  const browser = BROWSERS.find(([looks]) => looks.test(line))?.[1],
    device = deviceOf(line)
  return { name: browser && device ? `${browser} on ${device.on}` : 'Another device', kind: device?.kind ?? 'computer' }
}

/** What this one is called after "your". An iPad says it's a Mac, but no Mac is touched with several fingers. */
export function thisDevice() {
  const { name = 'device' } = deviceOf(navigator.userAgent) ?? {}
  return name === 'Mac' && navigator.maxTouchPoints > 1 ? 'iPad' : name
}
