// A successful paste is not proof that it is safe to delete text. Issue an
// undo only for an exact insertion into a single, still readable field.
// The renderer never gets the surrounding text. Confine state to "line".
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

struct InsertionRequest: Decodable {
  let id: String
  let after: String?
  let replacement: String?
  let nextId: String?
  let never: Never
}

struct Insertion {
  let id: String
  let place: Place
  let original: String
  let offset: Int
  let inserted: String
  var breaks: [Int] = []

  var end: Int { offset + inserted.utf16.count }
  var range: CFRange { CFRange(location: offset, length: inserted.utf16.count) }

  func matches(_ value: String?) -> Bool {
    guard let value = value.map(withPlainSpaces) else { return false }
    let before = withPlainSpaces(original)
    return holds(value, in: before) || holds(withoutLastBreak(value), in: withoutLastBreak(before))
  }
  private func holds(_ value: String, in original: String) -> Bool {
    guard !inserted.isEmpty, offset >= 0, offset <= original.utf16.count,
      value.utf16.count == original.utf16.count + inserted.utf16.count else { return false }
    let before = original.utf16, actual = value.utf16
    return actual.prefix(offset).elementsEqual(before.prefix(offset)) &&
      actual.dropFirst(offset).prefix(inserted.utf16.count).elementsEqual(inserted.utf16) &&
      actual.dropFirst(end).elementsEqual(before.dropFirst(offset))
  }
  /// The window's name isn't asked: TextEdit adds "Edited" to it at the first letter. Whoever asks this looks at the words in the box as well.
  func inBox(_ now: Place) -> Bool {
    place.window != nil && place.focused != nil && now.cursor == .box &&
      place.app == now.app && isSame(place.window, now.window) &&
      isSame(place.focused, now.focused) && place.label == now.label
  }
  func unchanged(_ now: Place) -> Bool {
    guard inBox(now), let box = now.focused, let caret = selectedRange(of: box),
      caret.length == 0, caret.location == end else { return false }
    return matches(inside(box).text)
  }
}

/// A page can keep a space at the end as one that never breaks the line. It's the same space.
private func withPlainSpaces(_ text: String) -> String { text.replacingOccurrences(of: "\u{a0}", with: " ") }
/// A box with formatting is never quite empty: a page keeps one line break in it, and takes it away with the first letter. It stands for nothing.
private func withoutLastBreak(_ text: String) -> String { text.hasSuffix("\n") ? String(text.dropLast()) : text }

private let receiptLifetime: TimeInterval = 40
nonisolated(unsafe) private var recent: Insertion?
func forgetInsertion() { recent = nil }

// A second sign can begin before the first paste. Only this exact paste
// may explain a changed caret. Don't search the field for similar text.
func permittedCaret(_ wanted: Words, _ now: Place, from pinned: CFRange, at: CFRange) -> Bool {
  let unmoved = pinned.location == at.location && pinned.length == at.length
  guard let request = wanted.insertion else { return unmoved }
  guard leftOut(now, by: request.never) == nil else { return false }
  guard let predecessor = request.after else { return unmoved }
  guard let last = recent, predecessor == last.id else { return false }
  if !isSame(last.place.focused, now.focused) { return unmoved }
  guard pinned.length == 0, pinned.location == last.offset || pinned.location == last.end ||
    last.breaks.contains(pinned.location) else { return false }
  return last.unchanged(now)
}

private func retainInsertion(_ entry: Insertion) {
  recent = entry
  let id = entry.id
  line.asyncAfter(deadline: .now() + receiptLifetime) { if recent?.id == id { forgetInsertion() } }
}

func rememberInsertion(_ request: InsertionRequest?, at start: CFRange?, in was: Place, before: Inside, added words: String) {
  let previous = recent
  recent = nil
  guard let request, let start, start.length == 0, let text = before.text.map(withPlainSpaces),
    let box = was.focused, was.cursor == .box, was.window != nil, canSet(box, kAXSelectedTextRangeAttribute),
    !isTypingHidden(), leftOut(was, by: request.never) == nil else { return }
  let now = place(in: was.app)
  guard isStill(was, now), isSame(was.focused, now.focused), was.label == now.label else { return }
  var entry = Insertion(id: request.id, place: now, original: text, offset: start.location, inserted: words)
  guard entry.unchanged(now) else { return }
  if let last = previous, request.after == last.id, last.inBox(now), last.end == start.location, last.matches(text) {
    entry = Insertion(id: request.id, place: now, original: last.original, offset: last.offset, inserted: last.inserted + words, breaks: last.breaks + [last.end])
  }
  retainInsertion(entry)
}

struct ReceiptState: Encodable { let joined: Bool; let lifetimeMs = Int(receiptLifetime * 1000) }
func receiptState(_ request: InsertionRequest) -> ReceiptState? {
  line.sync {
    guard let entry = recent, entry.id == request.id, !isTypingHidden(),
      leftOut(entry.place, by: request.never) == nil else { return nil }
    return ReceiptState(joined: !entry.breaks.isEmpty)
  }
}

struct AnotherBox: Decodable { let id: String; let target: String; let never: Never }
func otherBox(_ question: AnotherBox) -> Bool {
  line.sync {
    guard let entry = recent, entry.id == question.id, let pin = destination(question.target),
      pin.place.cursor == .box, pin.range?.length == 0, pin.place.focused != nil,
      !isSame(entry.place.focused, pin.place.focused), leftOut(pin.place, by: question.never) == nil,
      !isTypingHidden(), onMain({ inFront()?.processIdentifier }) == pin.place.app else { return false }
    return isExactly(pin.place)
  }
}

/// What's selected goes, or `text` takes its place. A page only does it for the keys, and WhatsApp's box too. Only on `line`.
private func write(_ text: String, over range: CFRange, in box: AXUIElement, of app: pid_t, stillThere: () -> Bool) -> Bool {
  guard isInPage(box) || !canSet(box, kAXSelectedTextAttribute) else { return AXUIElementSetAttributeValue(box, kAXSelectedTextAttribute as CFString, text as CFString) == .success }
  let was = inside(box)
  guard stillThere() else { return false }
  if text.isEmpty {
    guard press(CGKeyCode(kVK_Delete), with: [], into: app) else { return false }
  } else {
    func untouched() -> Bool {
      guard inside(box) == was, let now = selectedRange(of: box) else { return false }
      return now.location == range.location && now.length == range.length
    }
    let taken = paste(Copied(words: text), into: app, stillThere: stillThere, untouched: canPasteAgain(in: box, of: app) ? untouched : nil)
    guard taken == .whole || taken == .unknown else { return false }
  }
  let end = range.location + text.utf16.count
  for _ in 0..<looks {
    if inside(box) != was, let caret = selectedRange(of: box), caret.length == 0, caret.location == end { return true }
    Thread.sleep(forTimeInterval: lookEvery)
  }
  return false
}

enum Reversal: String, Encodable { case removed, replaced, changed, uncertain }
func reviseInsertion(_ request: InsertionRequest) -> Reversal {
  clipboardLine.sync {
    line.sync {
      guard let entry = recent, request.id == entry.id else { return .changed }
      forgetInsertion()
      let pid = entry.place.app
      func stillHere() -> Bool {
        !isTypingHidden() && mayType(into: pid, asking: false) && onMain { inFront()?.processIdentifier } == pid
      }
      guard stillHere(), let box = entry.place.focused else { return .changed }
      let replacement = request.replacement?.trimmingCharacters(in: .whitespacesAndNewlines)
      if replacement != nil && (replacement?.isEmpty == true || request.nextId == nil || request.nextId == entry.id) { return .changed }
      let now = place(in: pid)
      guard leftOut(now, by: request.never) == nil, entry.unchanged(now), stillHere() else { return .changed }
      var edited = false
      defer {
        if !edited, !isTypingHidden(), mayType(into: pid, asking: false),
           isSame(entry.place.window, part(kAXWindowAttribute, of: box)), cursor(in: box) == .box,
           entry.matches(inside(box).text),
           let remaining = selectedRange(of: box), remaining.location == entry.offset, remaining.length == entry.range.length {
          _ = select(CFRange(location: entry.end, length: 0), in: box)
        }
      }
      guard select(entry.range, in: box), stillHere(), entry.inBox(place(in: pid)), entry.matches(inside(box).text),
        let range = selectedRange(of: box), range.location == entry.offset, range.length == entry.range.length else { return .changed }
      // Exactly one edit. Never press Undo, delete a guessed span or retry.
      let text = replacement.map { (entry.inserted.hasPrefix(" ") ? " " : "") + $0 } ?? ""
      let wrote = write(text, over: entry.range, in: box, of: pid) { stillHere() && isSame(box, place(in: pid).focused) }
      lastPut = nil
      guard wrote, let changed = inside(box).text.map(withPlainSpaces) else { return .uncertain }
      guard let nextId = request.nextId, replacement != nil else {
        edited = withoutLastBreak(changed).utf16.elementsEqual(withoutLastBreak(entry.original).utf16)
        return edited ? .removed : .uncertain
      }
      let next = Insertion(id: nextId, place: now, original: entry.original, offset: entry.offset, inserted: text, breaks: entry.breaks)
      guard next.matches(changed), stillHere(), next.unchanged(place(in: pid)) else { return .uncertain }
      edited = true
      retainInsertion(next)
      return .replaced
    }
  }
}
