// What somebody has selected: the words, whether they're theirs to change, and where they are. Read when they start signing, never before.
import AppKit
@preconcurrency import ApplicationServices

/// More than this can't be asked about at once. The page is told that it was cut.
private let longestSelected = 12_000
/// How far up from the cursor a page is looked for that says what's selected in it.
private let stepsUp = 12
/// Of a box with more in it than this, the words are only looked for where they were.
private let longestSearched = 200_000

struct Selected {
  /// The box or the page they're in.
  let element: AXUIElement
  /// All of it, spaces and empty lines at its ends too.
  let words: String
  /// Where they start in the box, counted the way the Mac counts. A page doesn't say.
  let range: CFRange?
  let canChange: Bool
  /// On the screen, from the top left. The shape keeps clear of it.
  let frame: CGRect?
  /// A link in it goes when the words are changed.
  let hasLink: Bool
}

/// The same, for the page.
struct Selection: Encodable {
  struct Frame: Encodable { let x, y, width, height: Double }
  let words: String
  let canChange, isCut, hasLink: Bool
  let frame: Frame?
}

extension Selected {
  var said: Selection {
    let inner = words.trimmingCharacters(in: .whitespacesAndNewlines), isCut = inner.count > longestSelected
    return Selection(
      words: isCut ? String(inner.prefix(longestSelected)) : inner, canChange: canChange && !isCut, isCut: isCut, hasLink: hasLink,
      frame: frame.map { .init(x: $0.minX, y: $0.minY, width: $0.width, height: $0.height) })
  }
}

private func isBlank(_ words: String) -> Bool { words.allSatisfy(\.isWhitespace) }

private func ask(_ element: AXUIElement, _ name: String, about what: CFTypeRef) -> CFTypeRef? {
  var answer: CFTypeRef?
  return AXUIElementCopyParameterizedAttributeValue(element, name as CFString, what, &answer) == .success ? answer : nil
}

private func boxed(_ range: CFRange) -> AXValue? {
  var range = range
  return AXValueCreate(.cfRange, &range)
}

private func rect(_ answer: CFTypeRef?) -> CGRect? {
  var rect = CGRect()
  guard let answer, CFGetTypeID(answer) == AXValueGetTypeID(), AXValueGetValue(answer as! AXValue, .cgRect, &rect), rect.width > 0, rect.height > 0 else { return nil }
  return rect
}

func selectedRange(of box: AXUIElement) -> CFRange? {
  var range = CFRange()
  guard let found = read(box, kAXSelectedTextRangeAttribute), CFGetTypeID(found) == AXValueGetTypeID(), AXValueGetValue(found as! AXValue, .cfRange, &range) else { return nil }
  return range
}

func words(in range: CFRange, of box: AXUIElement) -> String? {
  boxed(range).flatMap { ask(box, kAXStringForRangeParameterizedAttribute, about: $0) as? String }
}

private func hasLink(in range: CFRange, of box: AXUIElement) -> Bool {
  guard let range = boxed(range), let text = ask(box, kAXAttributedStringForRangeParameterizedAttribute, about: range) as? NSAttributedString else { return false }
  var isThere = false
  text.enumerateAttributes(in: NSRange(location: 0, length: text.length)) { attributes, _, stop in
    guard attributes[.link] != nil || attributes[NSAttributedString.Key(kAXLinkTextAttribute.takeUnretainedValue() as String)] != nil else { return }
    isThere = true
    stop.pointee = true
  }
  return isThere
}

/// Only on `line`. Nothing of a password is ever read: whoever calls this has looked.
func selected(in focused: AXUIElement?, isBox: Bool) -> Selected? {
  guard let focused else { return nil }
  // In a terminal the cursor can be moved, but what's selected was printed there and can't be changed.
  let canChange = isBox && (canSet(focused, kAXSelectedTextAttribute) || canSet(focused, kAXValueAttribute))
  if let words = textOf(focused, kAXSelectedTextAttribute), !isBlank(words) {
    let range = selectedRange(of: focused)
    return Selected(
      element: focused, words: words, range: range, canChange: canChange,
      frame: range.flatMap(boxed).flatMap { rect(ask(focused, kAXBoundsForRangeParameterizedAttribute, about: $0)) },
      hasLink: canChange && (range.map { hasLink(in: $0, of: focused) } ?? false))
  }
  // Browsers say it in their own way, and it's the page that knows, not what has the cursor.
  var element: AXUIElement? = focused
  for _ in 0..<stepsUp {
    guard let now = element else { return nil }
    if let marks = read(now, "AXSelectedTextMarkerRange"), let words = ask(now, "AXStringForTextMarkerRange", about: marks) as? String, !isBlank(words) {
      return Selected(element: now, words: words, range: nil, canChange: canChange, frame: rect(ask(now, "AXBoundsForTextMarkerRange", about: marks)), hasLink: false)
    }
    element = part(kAXParentAttribute, of: now)
  }
  return nil
}

/// Selects the same words again, if they're still there just as they were. Otherwise nothing is touched.
func isSelectedAgain(_ old: Selected, in now: Place) -> Bool {
  let isIt = { selected(in: now.focused, isBox: now.cursor == .box)?.words == old.words }
  if isIt() { return true }
  guard let box = now.focused, var range = old.range else { return false }
  if words(in: range, of: box) != old.words {
    // Something was written or taken out in front of them. If they're there exactly once, it's them.
    let count = read(box, kAXNumberOfCharactersAttribute) as? Int ?? .max
    guard count <= longestSearched, let all = textOf(box, kAXValueAttribute) as NSString? else { return false }
    let first = all.range(of: old.words), last = all.range(of: old.words, options: .backwards)
    guard first.location != NSNotFound, first.location == last.location else { return false }
    range = CFRange(location: first.location, length: first.length)
  }
  guard let boxed = boxed(range), AXUIElementSetAttributeValue(box, kAXSelectedTextRangeAttribute as CFString, boxed) == .success else { return false }
  // Some boxes say yes and do nothing.
  for _ in 0..<5 {
    if isIt() { return true }
    Thread.sleep(forTimeInterval: 0.02)
  }
  return false
}
