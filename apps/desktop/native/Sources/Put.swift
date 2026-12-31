// Puts words where the cursor is, in whatever app is in front, and finds out if they really got there. No app is named here:
// it's the same for all of them. They're never put in twice.
import AppKit
@preconcurrency import ApplicationServices

struct Words: Decodable {
  var target: String? = nil
  let words: String
  /// They said "here" themselves, or clicked a box. Otherwise it has to be where they were when they started.
  let here: Bool
  /// They take the place of these.
  let over: Over?
  /// Which words those are, as the page knows them. It and we each remember something, so only when both mean the same is anything written over.
  let old: String?
  var insertion: InsertionRequest? = nil
}

enum Over: String, Decodable {
  /// What they had selected when they started.
  case selected
  /// What we put there last.
  case ours
  /// The same old words, which they've found and selected themselves by now. If it's anything else, the new ones only go beside it.
  case these
}

enum Landed: String, Encodable {
  /// The box has them. We looked.
  case isIn = "in"
  case behind
  /// The app asked for them. It doesn't say what's in its box, or something else is in there now.
  case unseen
  /// Nothing to write in here. Nothing was sent.
  case nowhere
  /// They're not where they were. Nothing was sent.
  case elsewhere
  case password
  /// These two leave the words on the clipboard, for Command and V.
  case notAllowed, notTaken
}

private let typedAtOnce = 20
let lookEvery: TimeInterval = 0.06
let looks = 20
/// Of a box with more in it than this only the length is looked at.
private let longestRead = 20_000

/// What's in a box, as far as it says.
struct Inside: Equatable { let count: Int?; let text: String?; var says: Bool { count != nil || text != nil } }

func inside(_ box: AXUIElement?) -> Inside {
  // A letter in Mail is a whole page, and that always says it's empty.
  guard let box, textOf(box, kAXRoleAttribute) != letterPage else { return Inside(count: nil, text: nil) }
  let count = read(box, kAXNumberOfCharactersAttribute) as? Int
  return Inside(count: count, text: (count ?? 0) > longestRead ? nil : textOf(box, kAXValueAttribute))
}

/// Every app has its own spaces, line breaks and quotation marks. The letters stay the same, and in "👍" there are none.
func letters(_ text: String) -> String {
  let only = String(String.UnicodeScalarView(text.unicodeScalars.filter(CharacterSet.alphanumerics.contains)))
  return only.isEmpty ? text.filter { !$0.isWhitespace } : only
}
func times(_ part: String, in whole: String) -> Int { part.isEmpty ? 0 : whole.components(separatedBy: part).count - 1 }

/// What happened to a box after words were put in.
enum Change { case ours, another, nothing }

/// Another person can write in the same box, and they themselves can go on typing. So it's looked if it's really these words. Only on `line`.
/// `place` is what they went in for: where the cursor was, or what was selected.
func change(in box: AXUIElement?, from before: Inside, by words: String, for place: CFRange?) -> Change {
  let now = inside(box), length = words.utf16.count, its = letters(words)
  if let box, let place, KakiteMac.words(in: CFRange(location: place.location, length: length), of: box) == words, now != before || place.length == length { return .ours }
  guard now != before else { return .nothing }
  // Right after they landed, the cursor is behind them.
  if let box, let end = selectedRange(of: box), end.location >= length, let last = KakiteMac.words(in: CFRange(location: end.location - length, length: length), of: box), letters(last) == its { return .ours }
  if let was = before.text, let text = now.text {
    if times(its, in: letters(text)) > times(its, in: letters(was)) { return .ours }
    // Shorter words can be a part of the old ones. Then they were there before too.
    guard let place, place.location + place.length <= was.utf16.count else { return .another }
    return letters(text) == letters((was as NSString).replacingCharacters(in: NSRange(location: place.location, length: place.length), with: words)) ? .ours : .another
  }
  // Too long to read, and the app says nothing about where. As many letters more could be anybody's.
  return .another
}

private func lands(_ words: String, for place: CFRange?, in box: AXUIElement?, from before: Inside) -> Change {
  var last = Change.nothing
  for _ in 0..<looks {
    last = line.sync { change(in: box, from: before, by: words, for: place) }
    if last == .ours { return last }
    Thread.sleep(forTimeInterval: lookEvery)
  }
  return last
}

/// Keys go to an app, and not to a box. So right before them it's looked at once more: is it still the very same box, with the cursor in it? Only on `line`.
func isExactly(_ was: Place) -> Bool {
  let now = place(in: was.app)
  return now.cursor != .password && was.focused != nil && isSame(was.focused, now.focused) && isStill(was, now)
}

/// Command and V goes to whoever has the keyboard. Right after typing to Kakite, that can still be us.
func isKeyboardTheirs() -> Bool {
  for _ in 0..<15 {
    if onMain({ NSApp.keyWindow?.styleMask.contains(.nonactivatingPanel) != true }) { return true }
    Thread.sleep(forTimeInterval: 0.02)
  }
  return false
}

/// What we put somewhere last, and where. So "no, warmer" needs nothing selected. Only touched on `line`.
nonisolated(unsafe) var lastPut: (place: Place, words: Selected)?

/// Right after they landed: they end where the cursor is now.
private func remember(_ words: String, in app: pid_t, epoch: UInt, record: () -> Void = {}) {
  line.sync {
    guard destinationEpoch == epoch, !isTypingHidden() else { return }
    record()
    lastPut = nil
    // Looked at again: the window's name often changes with the first words in it.
    let place = place(in: app)
    guard let box = place.focused, let end = selectedRange(of: box), end.length == 0 else { return }
    let length = words.utf16.count, range = CFRange(location: end.location - length, length: length)
    guard range.location >= 0, KakiteMac.words(in: range, of: box) == words else { return }
    lastPut = (place, Selected(element: box, words: words, range: range, canChange: true, frame: nil, hasLink: false, sides: sides(of: range, in: box)))
  }
}

/// The empty lines and spaces at the ends of what was there stay as they were.
private func asLong(_ words: String, as old: String) -> String {
  let isSpace: (Character) -> Bool = \.isWhitespace
  return String(old.prefix(while: isSpace)) + words + String(old.reversed().prefix(while: isSpace).reversed())
}

/// "Hello." and then "How are you?" need a space between them.
private func needsSpace(before box: AXUIElement?) -> Bool {
  guard let box, let at = selectedRange(of: box), at.location > 0, let last = words(in: CFRange(location: at.location - 1, length: 1), of: box)?.unicodeScalars.first else { return false }
  return CharacterSet.alphanumerics.contains(last) || ".,!?;:)…”’".unicodeScalars.contains(last)
}

/// Does the box itself take words, without the keys and the clipboard? Every page says it does, and then does nothing: Gmail, Slack and
/// all of Electron. So there it's always Command and V. Tried on 31 December 2026 with `pnpm write`. Only on `line`.
private func takesWords(_ box: AXUIElement) -> Bool {
  !isInPage(box) && !hasNoSize(box) && canSet(box, kAXSelectedTextAttribute) && canSet(box, kAXSelectedTextRangeAttribute) && inside(box).text != nil
}

/// Straight into the box, once. It works behind another app too, where a paste would go to the wrong one.
/// If the result is uncertain, never retry in the foreground.
private func putDirect(_ wanted: Words, into target: Destination, epoch: UInt, behind: Bool) -> Landed {
  let was = target.place
  guard was.window != nil, let box = was.focused, let range = target.range, range.length == 0 else { return .elsewhere }
  let result: (String, Inside, CFRange)? = line.sync {
    guard mayType(into: was.app, asking: false), isExactly(was), canSet(box, kAXSelectedTextAttribute) else { return nil }
    let before = inside(box)
    let words = (needsSpace(before: box) ? " " : "") + wanted.words.trimmingCharacters(in: .whitespacesAndNewlines)
    guard before.text != nil, !words.isEmpty, canSet(box, kAXSelectedTextRangeAttribute), isExactly(was), let at = selectedRange(of: box), at.length == 0,
      permittedCaret(wanted, was, from: range, at: at), destination(target.id) != nil,
      destinationEpoch == epoch, !isTypingHidden(), behind || onMain({ inFront()?.processIdentifier }) == was.app else { return nil }
    let wrote = AXUIElementSetAttributeValue(box, kAXSelectedTextAttribute as CFString, words as CFString)
    // Some apps time out after applying the change.
    return (words, wrote == .success ? before : Inside(count: nil, text: nil), at)
  }
  guard let (words, before, at) = result else { return .elsewhere }
  guard let original = before.text, lands(words, for: at, in: box, from: before) == .ours,
    line.sync(execute: { Insertion(id: target.id, place: was, original: original, offset: at.location, inserted: words).matches(inside(box).text) }) else { return .unseen }
  remember(words.trimmingCharacters(in: .whitespacesAndNewlines), in: was.app, epoch: epoch) {
    rememberInsertion(wanted.insertion, at: at, in: was, before: before, added: words)
  }
  return behind ? .behind : .isIn
}

/// Off the main thread: that's where the app's request for the words is answered.
/// `only`: into this box and no other.
func put(_ wanted: Words, only: AXUIElement? = nil) -> Landed {
  clipboardLine.sync {
    guard let app = onMain({ inFront()?.processIdentifier }) else { return wanted.target == nil ? .nowhere : .elsewhere }
    guard app != getpid() else { return .elsewhere }
    let (pin, fallback, isAllowed, epoch) = line.sync { (wanted.target.flatMap(destination), held, mayType(into: app, asking: false), destinationEpoch) }
    if isTypingHidden() { return .password }
    if wanted.target != nil && pin == nil { return .elsewhere }
    let was = pin?.place ?? fallback
    guard isAllowed else {
      onMain { copy(wanted.words) }
      return .notAllowed
    }
    let now = line.sync { place(in: app) }
    if now.cursor == .password { return .password }
    if let pin {
      guard pin.place.cursor != .nowhere else { return .nowhere }
      guard pin.place.cursor == .box, let its = pin.place.focused else { return .elsewhere }
      let isDirect = line.sync { takesWords(its) }
      if pin.place.app != app {
        guard wanted.over == nil && !wanted.here && isDirect else { return .elsewhere }
        return putDirect(wanted, into: pin, epoch: epoch, behind: true)
      }
      guard now.cursor == .box, isStill(pin.place, now), isSame(pin.place.focused, now.focused) else { return .elsewhere }
      if wanted.over == nil, wanted.insertion != nil, isDirect {
        return putDirect(wanted, into: pin, epoch: epoch, behind: false)
      }
      if wanted.over == nil, let was = pin.range {
        let matches = line.sync {
          guard let at = now.focused.flatMap(selectedRange) else { return false }
          return permittedCaret(wanted, now, from: was, at: at)
        }
        guard matches else { return .elsewhere }
      }
    }
    if let only, !isSame(now.focused, only) { return .elsewhere }
    guard isKeyboardTheirs() else { return .elsewhere }
    var old: Selected?
    switch wanted.over {
    case .these:
      let found = line.sync { selected(in: now.focused, isBox: now.cursor == .box) }
      if now.cursor == .nowhere || found?.canChange == false { return .nowhere }
      if let found, found.bare == wanted.old?.trimmingCharacters(in: .whitespacesAndNewlines) { old = found } else { guard line.sync(execute: { isBehindSelection(in: now) }) else { return .nowhere } }
    case .selected, .ours:
      // Nothing of theirs is written over that isn't exactly what it was, and exactly what the new words were made from.
      let (then, words) = line.sync { wanted.over == .ours ? (lastPut?.place, lastPut?.words) : (was, was?.selected) }
      guard let then, let words, isStill(then, now), then.focused != nil, isSame(then.focused, now.focused), words.canChange, words.bare == wanted.old?.trimmingCharacters(in: .whitespacesAndNewlines), line.sync(execute: { isSelectedAgain(words, in: now) }) else { return .elsewhere }
      old = words
    case nil:
      if !wanted.here {
        guard let was, isStill(was, now) else { return .elsewhere }
        if now.cursor == .nowhere { return .nowhere }
      }
      guard line.sync(execute: { isBehindSelection(in: now) }) else { return pin == nil ? .nowhere : .elsewhere }
    }

    // A line break at the end could send a message, or run a command.
    let trimmed = wanted.words.trimmingCharacters(in: .whitespacesAndNewlines)
    let (before, space, at) = line.sync { (inside(now.focused), old == nil && needsSpace(before: now.focused), now.focused.flatMap(selectedRange)) }
    let words = old.map { asLong(trimmed, as: $0.words) } ?? (space ? " " + trimmed : trimmed)
    /// Nil: nothing happened at all.
    let landed = { () -> Landed? in
      // They were there already.
      switch old?.words == words ? .ours : lands(words, for: at, in: now.focused, from: before) {
      case .ours:
        remember(space ? String(words.dropFirst()) : words, in: app, epoch: epoch) {
          rememberInsertion(old == nil ? wanted.insertion : nil, at: at, in: now, before: before, added: words)
        }
        return .isIn
      case .another: return .unseen
      case .nothing: return nil
      }
    }

    // Reading a long box takes a moment, and they can have clicked into another one.
    guard line.sync(execute: { isSame(part(kAXFocusedUIElementAttribute, of: AXUIElementCreateApplication(app)), now.focused) }), onMain({ inFront()?.processIdentifier }) == app else { return .elsewhere }
    func unchanged() -> Bool {
      let same = line.sync {
        guard destinationEpoch == epoch, !isTypingHidden() else { return false }
        guard let pin else { return isExactly(now) }
        guard destination(pin.id) != nil, isExactly(pin.place) else { return false }
        if let at {
          guard let range = now.focused.flatMap(selectedRange) else { return false }
          guard range.location == at.location && range.length == at.length else { return false }
          if wanted.over == nil, let was = pin.range, was.length == 0 { return permittedCaret(wanted, now, from: was, at: range) }
          return true
        }
        return true
      }
      return same && onMain { inFront()?.processIdentifier } == app
    }
    let (canAgain, isShown) = line.sync { (canPasteAgain(in: now.focused, of: app), now.focused.map(showsItsWords) == true) }
    func untouched() -> Bool { unchanged() && line.sync { inside(now.focused) == before } }
    let taken = paste(Copied(words: words), into: pin == nil ? nil : app, stillThere: unchanged, untouched: canAgain && at != nil ? untouched : nil)
    if taken == .moved { return .elsewhere }
    guard before.says else { return taken == .no ? .notTaken : .unseen }
    if let landed = landed() { return landed }
    guard taken != .no else { return .notTaken }
    // A code editor and Google Docs draw the words somewhere else than in the box that catches them. So it says nothing either way.
    guard isShown else { return .unseen }
    // It asked for the words and then did nothing with them, even the third time. Typing them could make two, if it was only slow:
    // so it gets the same time once more, and only where we can read that nothing came, and nothing else is selected by now.
    // A line break is never typed: it's the key that sends. And a page only gets it where words are known to be dropped.
    if before.text != nil, canAgain || !line.sync(execute: { now.focused.map(isInPage) == true }), !words.contains(where: \.isNewline) {
      if let landed = landed() { return landed }
      let isAsBefore = line.sync { isExactly(now) && inside(now.focused) == before && (old.map { isSelectedAgain($0, in: now) } ?? isBehindSelection(in: now)) }
      if isAsBefore, unchanged(), type(words, into: app), let landed = landed() { return landed }
    }
    guard unchanged() else { return .unseen }
    onMain { copy(trimmed) }
    return .notTaken
  }
}

private func type(_ text: String, into app: pid_t) -> Bool {
  let units = Array(text.utf16)
  var start = 0
  while start < units.count {
    var end = min(start + typedAtOnce, units.count)
    if end < units.count, UTF16.isLeadSurrogate(units[end - 1]) { end -= 1 }  // Never half an emoji.
    let piece = Array(units[start..<end])
    for isDown in [true, false] {
      guard let event = CGEvent(keyboardEventSource: nil, virtualKey: 0, keyDown: isDown) else { return false }
      // A key they still hold would make a shortcut of it.
      event.flags = []
      event.keyboardSetUnicodeString(stringLength: piece.count, unicodeString: piece)
      event.postToPid(app)
    }
    start = end
  }
  return true
}
