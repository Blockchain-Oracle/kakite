// Rules 2 and 46: an app that plays and listens is a meeting or a phone call, whatever it's called.
// Abu dictated to an assistant, and Kakite asked about a call. So where people talk to a machine it never comes up by itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asksAbout, callId, soundId } from '../../src/now/wants.ts'
import { callAt, COUNTS_AFTER_MS, isItACall } from '../../src/now/call.ts'

const both = { hears: true, plays: true },
  chrome = 'com.google.Chrome',
  is = (id: string, more: Partial<Parameters<typeof isItACall>[0]> = {}, known: { id: string }[] = []) =>
    isItACall({ id, ...both, ...more }, known).is,
  at = (address: string) => callAt({ address, title: '', isInFront: true })?.name,
  on = (...addresses: string[]) => addresses.map((address) => ({ address, title: '' }))

test('an app made for calls is in one while it hears and plays', () => {
  for (const id of ['us.zoom.xos', 'com.apple.FaceTime', 'com.microsoft.teams2', 'net.whatsapp.WhatsApp'])
    assert.equal(is(id), 'call')
  assert.equal(is('US.ZOOM.XOS'), 'call')
  assert.equal(is('com.microsoft.teams2.modulehost'), 'call')
  assert.equal(is('com.hnc.DiscordFake'), 'unknown')
})
test('a voice message in the same app only hears, and a video there only plays', () => {
  assert.equal(is('net.whatsapp.WhatsApp', { plays: false }), 'no')
  assert.equal(is('com.hnc.Discord', { hears: false }), 'no')
})
test('dictation, an assistant, a recorder and an emulator never come up by themselves', () => {
  for (const id of [
    'com.electron.wispr-flow',
    'com.openai.codex',
    'com.anthropic.claudefordesktop',
    'com.obsproject.obs-studio',
    'com.google.android.studio',
  ])
    assert.equal(is(id), 'machine')
})
test('2: an app nobody has heard of can be a meeting too, it only takes longer', () => {
  assert.equal(is('dev.somebody.new-meeting-app'), 'unknown')
  assert.ok(COUNTS_AFTER_MS.unknown > COUNTS_AFTER_MS.sure)
})
test('what they once called a call is one from then on', () => {
  const known = [{ id: 'org.studio.live' }]
  assert.equal(is('org.studio.live', {}, known), 'call')
  assert.equal(is('org.studio.live', { plays: false }, known), 'no')
})
test('whoever joins muted is in the call too', () => {
  const muted = { hears: false, isConnected: true }
  assert.equal(is('us.zoom.xos', muted), 'call')
  assert.equal(is(chrome, { ...muted, pages: on('https://meet.google.com/meet/abc-defg-hij') }), 'call')
  assert.equal(is(chrome, muted), 'machine')
})
test('a browser is in a call when a page with one is open in it', () => {
  assert.deepEqual(
    isItACall({ id: chrome, ...both, pages: on('https://x.com/home', 'https://meet.google.com/abc-defg-hij') }),
    { is: 'call', in: { name: 'Google Meet', logo: 'googlemeet' } },
  )
  assert.equal(is(chrome, { pages: on('https://chatgpt.com/', 'https://meet.google.com/landing') }), 'unknown')
  assert.equal(is(chrome), 'unknown')
  assert.equal(is(`${chrome}.app.kjgfgldnnfoeklkmfkjfagphfepbbdan`), 'call')
})
test('a chat that stands open behind something else is no call', () => {
  const whatsapp = { address: 'https://web.whatsapp.com/', title: 'WhatsApp' },
    chatgpt = { address: 'https://chatgpt.com/', title: 'ChatGPT', isInFront: true }
  assert.equal(is(chrome, { pages: [chatgpt, whatsapp] }), 'unknown')
  assert.equal(is(chrome, { pages: [{ ...whatsapp, isInFront: true }] }), 'call')
  // Nobody has a call's own page open by chance, so that one may stand anywhere.
  assert.equal(is(chrome, { pages: [chatgpt, ...on('https://app.slack.com/huddle/T1/C1')] }), 'call')
})
test('only the part of a site where calls are', () => {
  const calls = {
    'https://meet.google.com/abc-defg-hij?authuser=1': 'Google Meet',
    'https://meet.google.com/meet/abc-defg-hij': 'Google Meet',
    'https://app.zoom.us/wc/81234567890/join': 'Zoom',
    'https://app.zoom.us/wc/join/81234567890': 'Zoom',
    'https://teams.cloud.microsoft/v2/': 'Teams',
    'https://acme.webex.com/meet/ada': 'Webex',
    'https://app.slack.com/huddle/T1/C1': 'Slack',
    'https://discord.com/channels/1/2': 'Discord',
    'https://meet.jit.si/MondayMorning': 'Jitsi Meet',
    'https://acme.whereby.com/standup': 'Whereby',
  }
  for (const [address, name] of Object.entries(calls)) assert.equal(at(address), name, address)
  for (const address of [
    'https://meet.google.com/new',
    'https://zoom.us/pricing',
    'https://us05web.zoom.us/j/81234567890',
    'https://www.webex.com/pricing.html',
    'https://discord.com/download',
    'https://meet.jit.si/static/close.html',
    'https://whereby.com/pricing',
    'https://meet.google.com.evil.example/abc-defg-hij',
    'https://example.com/?go=meet.google.com/abc-defg-hij',
    'http://meet.google.com/abc-defg-hij',
    'not an address',
  ])
    assert.equal(at(address), undefined, address)
})
test('a window without an address is known by the code in its title, and by nothing less', () => {
  assert.equal(callAt({ title: 'Meet - abc-defg-hij' })?.name, 'Google Meet')
  assert.equal(callAt({ title: 'abc-defg-hij' })?.name, 'Google Meet')
  assert.equal(callAt({ title: 'Meet' }), undefined)
  assert.equal(callAt({ address: 'https://github.com/x', title: 'Meet - abc-defg-hij' }), undefined)
})
test('it asks about the meeting and about what plays, each by its own name', () => {
  const meet = {
      app: chrome,
      name: 'Chrome',
      plays: 1,
      hears: 1,
      call: { name: 'Google Meet', logo: 'googlemeet', since: 7 },
    },
    song = { app: 'com.spotify.client', plays: 3 }
  assert.deepEqual(asksAbout([song, meet], callId(meet)), {
    id: callId(meet),
    app: chrome,
    name: 'Google Meet',
    logo: 'googlemeet',
    isCall: true,
  })
  assert.equal(asksAbout([song, meet], soundId(song))?.isCall, false)
  // It's over, or the next one has begun.
  assert.equal(asksAbout([song], callId(meet)), undefined)
  assert.equal(asksAbout([{ ...meet, call: { ...meet.call, since: 8 } }], callId(meet)), undefined)
})
