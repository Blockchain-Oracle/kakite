// Puts text where the cursor is, in whatever app is in front, and says whether that app took it. And the way back.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

enum InsertResult: String, Encodable {
  case taken  // The app asked for the text after we pressed Cmd+V.
  case notTaken  // It never asked. The text stays on the clipboard for the person to paste.
  case typed  // Sent as key presses, which give no receipt.
  case otherApp  // The person has moved to another app. Nothing was sent.
  case otherPlace  // Another page or window of the same app.
  case passwordField
  case notAllowed
  case failed
}

private let typedPieceLength = 20
private let copyLooks = 32
private let copyLookEvery: TimeInterval = 0.025

/// Everything that must be true before a key is sent for someone. Nil means go ahead.
func whyNot(_ app: pid_t) -> InsertResult? {
  guard NSWorkspace.shared.frontmostApplication?.processIdentifier == app else { return .otherApp }
  guard !IsSecureEventInputEnabled() else { return .passwordField }
  guard mayInsert(into: NSRunningApplication(processIdentifier: app)?.bundleIdentifier, asking: false) else {
    return .notAllowed
  }
  return nil
}

/// Call off the main thread: the app's request for the text is answered there.
func insert(_ text: String, into app: pid_t, byTyping: Bool) -> InsertResult {
  clipboardLine.sync {
    if let reason = whyNot(app) { return reason }
    if place(in: app).isPassword { return .passwordField }
    return byTyping ? type(text, into: app) : paste(.text(text))
  }
}

/// A file, as if they had copied it in Finder and pressed Cmd+V there.
func insert(fileAt path: String, into app: pid_t) -> InsertResult {
  clipboardLine.sync {
    if let reason = whyNot(app) { return reason }
    if place(in: app).isPassword { return .passwordField }
    return paste(.file(URL(fileURLWithPath: path)))
  }
}

/// Cmd+Z, once, in the app the words went into.
func undo(in app: pid_t) -> Bool {
  guard whyNot(app) == nil, let keyZ = onMain({ keyCode(for: "z") }) else { return false }
  return press(keyZ, with: .maskCommand)
}

enum SendKey: String, Decodable {
  case plain = "return"
  case command = "command-return"
  case mail = "command-shift-d"
}

/// The app's own key for sending, once. The person has just pressed for it.
func send(with key: SendKey, in app: pid_t) -> Bool {
  guard whyNot(app) == nil, !place(in: app).isPassword else { return false }
  switch key {
  case .plain: return press(CGKeyCode(kVK_Return), with: [])
  case .command: return press(CGKeyCode(kVK_Return), with: .maskCommand)
  case .mail:
    guard let keyD = onMain({ keyCode(for: "d") }) else { return false }
    return press(keyD, with: [.maskCommand, .maskShift])
  }
}

/// Puts a better sentence in the place of the one that's there. Nothing is sent if that one was changed.
func swap(_ old: String, for new: String, in app: pid_t) -> InsertResult {
  clipboardLine.sync {
    if let reason = whyNot(app) { return reason }
    return selectLast(old, in: app) ? paste(.text(new)) : .notTaken
  }
}

/// The selected text. If the app won't say, it's copied for a moment and the clipboard is put back.
func selection(in app: pid_t) -> String? { clipboardLine.sync { selected(in: app) } }

private func selected(in app: pid_t) -> String? {
  guard whyNot(app) == nil else { return nil }
  if let text = selectedText(in: app) { return text }
  if place(in: app).isPassword { return nil }
  guard let keyC = onMain({ keyCode(for: "c") }) else { return nil }
  let (saved, before) = onMain { (saveClipboard(.general), NSPasteboard.general.changeCount) }
  guard press(keyC, with: .maskCommand) else { return nil }
  for _ in 0..<copyLooks {
    Thread.sleep(forTimeInterval: copyLookEvery)
    let copied: String?? = onMain {
      let board = NSPasteboard.general
      guard board.changeCount != before else { return .none }
      let text = board.string(forType: .string)
      restoreClipboard(board, to: saved)
      return .some(text)
    }
    if let copied { return copied }
  }
  return nil
}

/// For browsers, where a sent Cmd+V is sometimes dropped. One line only: Return could send a message.
func type(_ text: String, into app: pid_t) -> InsertResult {
  let units = Array(text.replacing("\n", with: " ").utf16)
  var start = 0
  while start < units.count {
    var end = min(start + typedPieceLength, units.count)
    if end < units.count, UTF16.isLeadSurrogate(units[end - 1]) { end -= 1 }  // Never split an emoji.
    let piece = Array(units[start..<end])
    for isDown in [true, false] {
      guard let event = CGEvent(keyboardEventSource: nil, virtualKey: 0, keyDown: isDown) else { return .failed }
      event.keyboardSetUnicodeString(stringLength: piece.count, unicodeString: piece)
      event.postToPid(app)
    }
    start = end
  }
  return .typed
}
