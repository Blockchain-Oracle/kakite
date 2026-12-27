import { signedWords } from '../../signed-words'

// The pages round the product: getting the Mac app, help, what's new, and what we promise.
type NewsItem = { on: 'both' | 'web' | 'mac'; name: string; body: string }

export const en = {
  /** The short version at the top of a page, signed. */
  signed: signedWords.en,
  updated: (date: string) => `Last changed on ${date}.`,

  download: {
    title: 'Kakite for Mac',
    about: 'Your camera drops from the top of the screen. Sign, and the words go where you were typing.',
    lead: 'Your camera drops from the top of the screen. Sign, and the words go where you were typing.',
    try: 'Press the keys to see it.',
    again: 'Press them again.',
    soon: 'You can’t download it yet: it’s on its way. The web page does the same four jobs today.',
    open: 'Open it in the browser',
    get: 'Download for Mac',
    chips: { arm64: 'Apple chip', x64: 'Intel chip' },
    which: 'Not sure which? Open the Apple menu and choose About This Mac.',
    needs: 'macOS 14.2 or newer. Free.',
    file: (version: string, megabytes: number, date: string) => `Version ${version}, ${megabytes} MB, ${date}.`,
    steps: {
      title: 'Ready in three steps.',
      list: [
        { name: 'Move it over', body: 'Open the file and drag Kakite to Applications.' },
        { name: 'Allow the camera', body: 'Your Mac asks once. It’s on only while you sign.' },
        { name: 'Let it write for you', body: 'Your Mac asks once more. Without it, your words are copied and you paste them.' },
      ],
    },
    adds: {
      title: 'What only the Mac app can do.',
      list: [
        { name: 'Write in the app you’re in', body: 'Mail, Slack, a form, a search box. Two keys, and your words are there.' },
        { name: 'See what you’re answering', body: 'If you turn it on, it reads the message in front of you when you press.' },
        { name: 'Caption any call or video', body: 'It listens to the Mac’s own sound, so it works in every call app.' },
        { name: 'Sign anything on screen to you', body: 'Select it, or draw a box round it.' },
        { name: 'Add reminders and events', body: 'Straight into your Mac’s own apps. You press before anything is added.' },
        { name: 'Start with a wave', body: 'No keys at all, if you want that.' },
      ],
    },
    remove: 'To remove it, drag Kakite from Applications to the Bin.',
  },

  help: {
    title: 'What do you need help with?',
    /** Beside the box: their question in signs, instead of typed. */
    sign: 'Sign your question',
    signed: 'What it read. Change it if it’s wrong.',
    about: 'How to get read right, and what to do when something doesn’t work.',
    search: 'Search, like “camera”',
    clear: 'Clear',
    found: (many: number) => (many === 1 ? '1 answer' : `${many} answers`),
    none: 'Nothing about that here.',
    noneFix: 'Try one word, like “camera” or “names”.',
    open: 'Open it',
    groups: { read: 'How to sign so it reads you well', fix: 'Something went wrong', do: 'How to…' },
    read: {
      far: { ask: 'Sit back', lines: ['Your face and both hands should fit in the picture, with some room at the sides. About an arm’s length from the screen, or a bit more.'] },
      light: { ask: 'Face the light', lines: ['Sit with a window or a lamp in front of you. With the light behind you, your hands are only a dark shape.'] },
      height: { ask: 'Lift the camera to your eyes', lines: ['Put a few books under a laptop. From below, your hands cover your face.'] },
      done: { ask: 'Put your hands down when you’re done', lines: ['That’s how it knows you’ve finished. Sign at your normal speed. Slow signing doesn’t help it.'] },
      check: { ask: 'Look at names, days and numbers', lines: ['They’re marked in pink, because they’re easy to misread and they matter most. Press one to change it.', 'A name it keeps getting wrong? Add it under My words, and it’s spelled your way from then on.'] },
      limits: { ask: 'What it can’t read', lines: ['Other sign languages. It reads American Sign Language only.', 'Two people signing at once, a very dark room, or hands that leave the picture.', 'Songs and poems. It looks for plain meaning, and the art is lost.'] },
    },
    fix: {
      camera: [
        'Chrome or Edge: press the sign at the left of the address, turn Camera on, then load the page again.',
        'Safari on a Mac: open the Safari menu, choose Settings for this website, and set Camera to Allow.',
        'Firefox: press the crossed-out camera beside the address and take the block away.',
        'iPhone: open Settings, then Apps, Safari, Camera, and choose Allow.',
        'Mac: open System Settings, then Privacy & Security, Camera, and turn on your browser, or Kakite.',
      ],
      'no-camera': ['Is there a cover over it, or a switch on the side of the computer?', 'No camera at all? Film yourself on your phone and choose that video here.'],
      'camera-busy': ['Often it’s a call that’s still open in Zoom, Teams, Meet or FaceTime. End it, or turn its camera off.'],
      browser: ['An up-to-date Chrome, Edge, Safari or Firefox works. A page that opens inside another app often can’t film. Open it in your real browser.'],
      'nothing-seen': ['Sit back until both hands are in the picture, and turn on a light in front of you.'],
      misread: { ask: 'It read me wrong.', lines: ['Press the words and change them, or sign it again.', 'When two readings don’t match, you see both and pick one.'] },
      used: ['We pay for every second that’s read, so each person gets about two and a half minutes of signing a day. It starts again the next day.', 'Typing, everything you kept, and most of the rest go on working.'],
      waiting: ['Your clip stays on your device until it’s read. Nothing is lost.', 'The page “Is it working?” shows what’s down right now.'],
      clip: ['MP4, MOV and WebM files work. Signing for a sentence can be up to 60 seconds, a whole video up to an hour.'],
      sound: ['Chrome or Edge: when you choose the call’s tab, switch on “Also share tab audio” in the same window.', 'A call app that isn’t in the browser? Put it on speaker and choose the microphone, or use the Mac app.'],
      microphone: ['Allow it at the left of the address, then load the page again.', 'Mac: open System Settings, then Privacy & Security, Microphone, and turn on your browser.'],
      'mac-writes': { ask: 'On the Mac, the words don’t go in.', lines: ['Open System Settings, then Privacy & Security, Accessibility, and turn on Kakite. Until then your words are copied, and you press ⌘V.', 'A few apps don’t let anyone write in them. Your words are copied there too.'] },
    },
    do: {
      answer: { ask: 'Answer a message by signing', lines: ['Paste the message on the Sign page, or drop a picture of it. Sign your answer. It uses the day, the names and the place from the message.'] },
      act: { ask: 'Have something done', lines: ['Sign it: “Remind me on Friday.” “Email Sam that I’m late.” You see what it understood. It happens when you press, never before.'] },
      apps: { ask: 'Connect an app', lines: ['Open My apps, find yours, and press Connect. You sign in at the app itself, so we never see your password.', 'Then sign what you want done in it: “Tell the team I’m late.” A card shows what goes where. It happens when you press.'] },
      read: { ask: 'Have a letter signed to you', lines: ['Paste it, or take a photo of it, on the page Read to me. Press a word to see what it means.'] },
      captions: { ask: 'Put English under a video', lines: ['Choose a video you’ve signed. Check each line, then save it with the words on it, or save the words as their own file.'] },
      calls: { ask: 'Use it in a call', lines: ['Open Calls, choose the call’s tab or your microphone, and press Allow. What they say is written. Sign your answer, and paste it or have it said aloud.', 'Tell the others first. In some places you have to.'] },
      language: { ask: 'Send it in another language', lines: ['Sign it. Press More under the sentence, then choose the language at Write it in. Your English stays above it, so you can check.'] },
      phone: { ask: 'Keep it on your phone', lines: ['iPhone: press Share, then Add to Home Screen. Android: press the three dots, then Add to Home screen.'] },
      keys: { ask: 'Use the keys on the Mac', lines: ['Option and Space: sign, and it’s written where you were typing.', 'Shift, Option and Space: ask something, have it done, or have the words you selected signed to you.'] },
      forget: { ask: 'Delete what it knows', lines: ['Open What you signed. Delete one line, one day, or everything. It’s gone from this device, and it was never anywhere else on our side.'] },
    },
    still: 'Still stuck?',
    write: 'Tell us what happened',
  },

  news: {
    title: 'What’s new',
    about: 'What changed in Kakite, newest first.',
    all: 'Everything',
    web: 'Browser',
    mac: 'Mac',
    list: {
      first: {
        name: 'The first version',
        body: 'Sign it once, roughly. It’s written, or it’s done.',
        items: [
          { on: 'both', name: 'Sign', body: 'What you sign is read twice. The words worth a second look are marked.' },
          { on: 'both', name: 'It knows what you mean', body: 'Paste a message and sign “yes, after three”. It takes the day and the names from the message.' },
          { on: 'both', name: 'Things get done', body: 'Reminders, events and searches, or something in an app you’ve connected. You see it first, then you press.' },
          { on: 'both', name: 'Read to me', body: 'A letter, a photo or a message, signed to you. Press a word for its meaning.' },
          { on: 'both', name: 'Videos', body: 'The English under a video you’ve signed.' },
          { on: 'both', name: 'Calls', body: 'What they say in words, and your answer said aloud.' },
          { on: 'both', name: 'It remembers', body: 'What people asked you, and when. It’s kept on your device.' },
          { on: 'web', name: 'On your phone', body: 'Put it on the home screen, and share messages and videos to it.' },
          { on: 'mac', name: 'In every app', body: 'Two keys, and your words go where you were typing.' },
          { on: 'mac', name: 'What’s waiting', body: 'Who needs an answer from you, once a day, if you turn it on.' },
        ] as NewsItem[],
      },
    },
  },

  privacy: {
    title: 'Privacy: what happens to your signing',
    about: 'Who sees your video, your words and your calls, and for how long.',
    short: ['A computer reads your video. Sign-Speak can keep it and train its AI with it.', 'We keep your video for five minutes, then delete it. Your own copy stays on this device.', 'You can delete everything on this device. For Sign-Speak’s copy, ask them.', 'No ads, nothing for sale, and nobody follows you around the web.'],
    columns: { what: 'What', who: 'Who gets it', long: 'How long' },
    rows: [
      { what: 'Your signing', who: 'Sign-Speak’s AI reads it. They may use it to train their AI.', long: 'Us: five minutes. Sign-Speak: as their own policy says.' },
      { what: 'Your words in English', who: 'OpenAI tidies them and works out what you want. We also send a few things Kakite remembers, if they help.', long: 'Us: not at all. OpenAI: up to 30 days. They don’t train with it.' },
      { what: 'What you signed, and what it remembers', who: 'It’s kept on your device. OpenAI picks out what’s worth remembering. You can turn that off.', long: 'Until you delete it.' },
      { what: 'Messages, letters and photos you give it', who: 'OpenAI turns them into plain English. Sign-Speak’s avatar signs them.', long: 'Us: not at all. OpenAI: up to 30 days.' },
      { what: 'The sound of a call', who: 'Sign-Speak writes down what’s said. If you ask for notes, OpenAI writes them.', long: 'We never save the sound. The words stay on your device.' },
      { what: 'A reading you tell us was wrong', who: 'Sign-Speak, only when you press Send.', long: 'As their own policy says.' },
      { what: 'What’s on your Mac’s screen', who: 'Only if you turn it on: the text round your cursor goes to OpenAI when you press the key. Never a password box. Never a private window either, except in Safari, which doesn’t say which ones are private.', long: 'Us: not at all. OpenAI: up to 30 days.' },
      { what: 'Your mail and calendar on the Mac', who: 'Only if you turn it on: the newest messages, or the days you asked about, go to OpenAI.', long: 'Us: not at all. OpenAI: up to 30 days.' },
      { what: 'Apps you connect', who: 'Only if you connect one. Composio holds the permission and passes on what you ask for. OpenAI gets what’s needed for the thing you signed. Your password goes to the app alone.', long: 'Us: not at all. Composio: a record, for up to a year. OpenAI: up to 30 days.' },
      { what: 'Your visits', who: 'Us. One cookie with a random number, to share the free signing fairly. Your internet address is kept only as a code that can’t be turned back.', long: 'The cookie: 60 days. How much you signed each day: 31 days.' },
    ],
    more: [
      { name: 'What we never do', lines: ['We train no AI with your signing, your words or your calls.', 'We have no accounts, no ads and no trackers.', 'Nothing you sign is sent to another person until you press.'] },
      { name: 'Other people', lines: ['Someone else in your video or your call? Tell them first. In some places the law asks for it.'] },
      { name: 'Deleting', lines: ['On your device: open What you signed, and delete a line, a day or everything.', 'An app you connected: press Disconnect in My apps, and the permission is gone.', 'At Sign-Speak, OpenAI or Composio: ask them. Their policies say how.'] },
    ],
    theirs: { sign: 'Sign-Speak’s privacy policy', openai: 'How OpenAI handles it', composio: 'Composio’s privacy policy' },
  },

  terms: {
    title: 'Terms: what you can count on',
    about: 'What Kakite is for, what it isn’t for, and who decides.',
    short: ['It can make mistakes. Look at the words before you send them.', 'Not for emergencies, health, the police, the court or money.', 'It never sends anything by itself. You press.', 'It’s free. Everyone gets some signing each day.'],
    more: [
      { name: 'It makes mistakes', lines: ['Reading signs is hard, and a wrong word can change a sentence. We read everything twice and mark what matters, and it still goes wrong. What you send is your decision.'] },
      { name: 'What it isn’t for', lines: ['Medical decisions or an emergency. Call for help the way you always do.', 'Loans, banking or any other decision about money.', 'The police, a court, or anything with legal weight. Ask for a qualified interpreter. In many places you have a right to one.'] },
      { name: 'Your signing is yours', lines: ['You keep every right to what you sign and to your videos. You let us, Sign-Speak, OpenAI and, for your connected apps, Composio use them to do what you asked for. What they may do beyond that is in their own terms.'] },
      { name: 'Fair use', lines: ['Each person gets a share of the free signing each day. Please don’t work around it.', 'Don’t film people who haven’t said yes.', 'Don’t use what comes out to train another sign language AI. Sign-Speak’s terms forbid it, and so do we.'] },
      { name: 'What we can’t promise', lines: ['It comes as it is. It leans on Sign-Speak and OpenAI, and stops when they do. It may change or end.', 'As far as the law allows, we don’t pay for what goes wrong because of a misread word. That’s why you always look first.'] },
    ],
    theirs: 'Sign-Speak’s terms',
  },

  accessibility: {
    title: 'Accessibility: how it works for you',
    about: 'How Kakite works with only a keyboard, without sound, with big text and with a screen reader.',
    short: ['Everything works with only the keyboard.', 'You never need to hear anything.', 'You can make all the text bigger.', 'Something doesn’t work for you? Tell us.'],
    more: [
      { name: 'What we do', lines: ['You never need sound to understand something. What’s said is written, and what’s written can be signed.', 'You never need color either. A word to check is underlined as well as pink.', 'Text can grow to 200% and the page still fits. Buttons are at least 44 pixels high.', 'If your computer is set to less movement, nothing here moves by itself.', 'What you agree to is signed as well as written, because English may be your second language.'] },
      { name: 'What we aim for', lines: ['The international guidelines, WCAG 2.2, at level AA. We check each page with only the keyboard, with an automatic checker, and we read the text a screen reader gets.'] },
      { name: 'What doesn’t work well yet', lines: ['The avatar signs names, days and numbers wrong at times. That’s why the text is always beside it.', 'Only American Sign Language, and only from English.', 'We haven’t tried it with every screen reader, or with a braille display.'] },
    ],
  },

  credits: {
    title: 'Credits: what others made',
    about: 'Everything in Kakite that other people made, and the license it comes under.',
    lead: 'Kakite is our own work. These are the parts that other people made.',
    services: { name: 'Services', list: [{ name: 'Sign-Speak', body: 'Reads the signing, signs to you, writes down what’s said and reads answers aloud.' }, { name: 'OpenAI', body: 'Tidies the English and works out what you want.' }, { name: 'Composio', body: 'Connects the apps you choose, and holds the permission you gave them.' }] },
    signers: { name: 'The people who sign', body: 'They’re Sign-Speak’s avatars, not real people. They sign our own sentences, and we checked every one with both of Sign-Speak’s readers.' },
    voices: { name: 'The voices in our example call', body: 'Made with Sign-Speak’s text to speech, from our own script.' },
    parts: 'Pieces of the design',
    code: 'Code that runs in it',
    texts: 'Every license in full',
  },
}
export type SiteWords = typeof en
