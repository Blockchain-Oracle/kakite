// Puts words where the cursor is, in whatever app is in front, and finds out if they really got there. No app is named here:
// it's the same for all of them. They're never put in twice.
import AppKit
@preconcurrency import ApplicationServices

struct Words: Decodable {
  let words: String
  /// They said "here" themselves, or clicked a box. Otherwise it has to be where they were when they started.
  let here: Bool
}

enum Landed: String, Encodable {
  /// The box has them. We looked.
  case isIn = "in"
  /// The app asked for them, and doesn't say what's in its box.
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
private let lookEvery: TimeInterval = 0.06
private let looks = 20
/// Of a box with more in it than this only the length is looked at.
private let longestRead = 20_000

/// What's in a box, as far as it says.
private struct Inside: Equatable { let count: Int?; let text: String?; var says: Bool { count != nil || text != nil } }

private func inside(_ box: AXUIElement?) -> Inside {
  guard let box else { return Inside(count: nil, text: nil) }
  let count = read(box, kAXNumberOfCharactersAttribute) as? Int
  return Inside(count: count, text: (count ?? 0) > longestRead ? nil : textOf(box, kAXValueAttribute))
}

private func changes(_ box: AXUIElement?, from before: Inside) -> Bool {
  for _ in 0..<looks {
    if line.sync(execute: { inside(box) }) != before { return true }
    Thread.sleep(forTimeInterval: lookEvery)
  }
  return false
}

/// "Hello." and then "How are you?" need a space between them.
private func needsSpace(before box: AXUIElement?) -> Bool {
  var at = CFRange(), one = CFRange()
  guard let box, let found = read(box, kAXSelectedTextRangeAttribute), CFGetTypeID(found) == AXValueGetTypeID(), AXValueGetValue(found as! AXValue, .cfRange, &at), at.location > 0 else { return false }
  one = CFRange(location: at.location - 1, length: 1)
  var answer: CFTypeRef?
  guard let range = AXValueCreate(.cfRange, &one), AXUIElementCopyParameterizedAttributeValue(box, kAXStringForRangeParameterizedAttribute as CFString, range, &answer) == .success,
    let last = (answer as? String)?.unicodeScalars.first
  else { return false }
  return CharacterSet.alphanumerics.contains(last) || ".,!?;:)…”’".unicodeScalars.contains(last)
}

/// Off the main thread: that's where the app's request for the words is answered.
func put(_ wanted: Words) -> Landed {
  clipboardLine.sync {
    guard let app = onMain({ NSWorkspace.shared.frontmostApplication?.processIdentifier }) else { return .nowhere }
    let (was, isAllowed) = line.sync { (held, mayType(into: app, asking: false)) }
    guard isAllowed else {
      onMain { copy(wanted.words) }
      return .notAllowed
    }
    let now = line.sync { place(in: app) }
    if now.cursor == .password { return .password }
    if !wanted.here {
      guard let was, isStill(was, now) else { return .elsewhere }
      if now.cursor == .nowhere { return .nowhere }
    }

    // A line break at the end could send a message, or run a command.
    let trimmed = wanted.words.trimmingCharacters(in: .whitespacesAndNewlines)
    let (before, space) = line.sync { (inside(now.focused), needsSpace(before: now.focused)) }
    let words = space ? " " + trimmed : trimmed

    guard paste(words) else { return .notTaken }
    guard before.says else { return .unseen }
    if changes(now.focused, from: before) { return .isIn }
    // It asked for the words and then did nothing with them. Browsers do that now and then. The paste is over, so typing can't make two of them.
    // A line break is never typed: it's the key that sends.
    if !words.contains(where: \.isNewline), type(words, into: app), changes(now.focused, from: before) { return .isIn }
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
      event.keyboardSetUnicodeString(stringLength: piece.count, unicodeString: piece)
      event.postToPid(app)
    }
    start = end
  }
  return true
}
