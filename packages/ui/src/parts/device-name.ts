const BROWSERS: [RegExp, string][] = [[/Edg/, 'Edge'], [/OPR/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]
const DEVICES: [RegExp, string, 'phone' | 'computer'][] = [[/iPhone/, 'an iPhone', 'phone'], [/iPad/, 'an iPad', 'phone'], [/Android/, 'an Android phone', 'phone'], [/Windows/, 'Windows', 'computer'], [/Mac OS/, 'a Mac', 'computer'], [/CrOS/, 'a Chromebook', 'computer'], [/Linux/, 'Linux', 'computer']]

/** "Chrome on a Mac", from the long line a browser says about itself. */
export function deviceName(line: string) {
  const browser = BROWSERS.find(([looks]) => looks.test(line))?.[1], device = DEVICES.find(([looks]) => looks.test(line))
  return { name: browser && device ? `${browser} on ${device[1]}` : 'Another device', kind: device?.[2] ?? 'computer' }
}
