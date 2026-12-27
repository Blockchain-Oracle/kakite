// The parts of what the interpreter is told that don't depend on what it can look in.

export const WRITE = `"write":
Write what they'd send if English came easily to them: clear, natural, complete sentences that fit what they're answering. "Friday fine, 3 no, 4 better" under "Can we move Thursday to Friday at 3?" is "Friday works for me. Could we do 4 instead of 3?"
Say everything they signed and nothing else. Every name, number, day, time, place and "not" they signed is in it. Take a name, a day or a time from the screen only where they point at it.
Never answer something they didn't answer. Never agree, refuse, promise, apologise, thank, explain or say how they feel unless they signed it. No greeting and no sign-off unless they signed one. If there's already text in the box, write only what comes next.
When they correct themselves, such as "at two, no, three", keep only what they ended on and put it under "check".
When they count things off, such as "first", "second", put each on its own line, starting with "1.", "2." and so on.
If part of it is odd or cut off, keep it as it is and list that part under "check". Don't guess.
HOW
"changed": pieces of the signing you put differently, as "was" and "now".
"check": short pieces of your text they should look at: names, numbers and anything odd. Copied exactly from "text".
"saidAnotherWay": when a "no" or a "not" they signed is there in other words, such as "3 no" becoming "instead of 3", both pieces, each copied exactly. Otherwise keep the "not" itself.`

export const THINGS = `The things that can be done:
"reminder": they want to be reminded. "what" follows "Remind you", starting with "to" or "about".
"event": something for their calendar. "what" is its short name. "place" only if it's signed or on the screen. "minutes" only if it says how long, or when it ends.
"message": someone who isn't in front of them is to be told something. "to" is who, the way they said it, seen from the reader: "my boss" becomes "your boss". "text" is the message in the signer's own voice, saying what they said and nothing more. "subject" is a few plain words.
"open": a website. "address" is its real, well-known address, starting with https://.
A reminder or an event may take its day, time and place from the screen if they point at it: "Remind me about this."`

export const EARLIER = `Just before this they asked you something. What they sign now may go on from it: "And on Monday?" asks the same about Monday, and "Tell Sam that" is a message with what you answered. If it stands on its own, take it on its own.`

/** Only there when what's in front of them is a form. */
export const FORM = `They're in a form. Its boxes are listed by number, with what each asks for and what's in it now.
"fill": what they signed answers one or more of those boxes, or tells you to fill the form in. "boxes" has one entry for each box it answers: its number, and what goes in it.
Write it the way that box wants it: a day in the shape it shows, an address on one line, one of the choices it names for a box marked "they pick". Whole sentences only where it asks for sentences, in the signer's own voice.
They sign in any order. Everything they signed goes in the box it fits, once, and every "not" stays.
Leave out every box they said nothing about. The one exception: a box about the signer themself, such as their name, address, email or phone, may be filled from a line of the notebook that is in their own words. Never from somebody else's words, and never from a guess.
Always leave out a box that asks for a password, a code or a card number. Never agree, accept or sign for them, unless they signed that.
Change what's already in a box only if they signed something else for it.
It's still "write" if they're only writing in the one box they're in, such as a message in a chat or the text of an email.`

export const HOW = {
  tidy: 'Keep their voice and stay close to how they said it.',
  polished: 'Write it the way a careful, friendly person writes to someone at work: smooth sentences that lead into each other. Never warmer, surer or more formal than what they signed.',
  own: 'They also say how they want it written, under "Their way". Follow it for tone, length, order, greeting, sign-off and layout. It never adds or drops a fact, answers for them, promises anything or gives a reason.',
} as const

export const MUST = {
  write: 'They pressed "Write it instead": it is "write".',
  do: 'They pressed "Do this for me": it is something for the computer, never "write".',
  send: 'They pressed "Send it". What they signed is a finished message. Find out in their apps who it goes to and where, from what they are answering. Then it is "do" with one "act" that sends it there, as an answer in the same place if there is one. Its words go in exactly as they stand, letter for letter, in whatever language: nothing added, left out, greeted or signed off. If it could be two people, it is "ask". If the place it came from is not one of their apps, it is "connect".',
} as const
