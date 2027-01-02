// What somebody has selected: the words, whether they're theirs to change, and where they are. Read when they start signing, never before.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

/// More than this can't be asked about at once. The page is told that it was cut. Counted like the server does, where an emoji is two or more.
private let longestSelected = 12_000
/// So many letters on each side of them are remembered, to know them again.
private let sideLength = 20
/// How far up from the cursor a page is looked for that says what's selected in it.
private let stepsUp = 12
/// Of a box with more in it than this, the words are only looked for where they were.
private let longestSearched = 200_000
/// They've just pressed their key and are waiting. After so many parts, or this long, no more links are looked for.
private let mostParts = 250, longestLinks: TimeInterval = 0.12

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
  /// The words of the first link in it. It goes when they're changed.
  let link: String?
  /// What stands before and after them.
  var sides: Sides?
  /// A page's own way to say where they are. It can only be compared.
  var marks: CFTypeRef?
  /// The same words as they stand on a page they only read.
  var stretch: Stretch?
}

struct Sides { let before, after: String }

/// The same, for the page.
struct Selection: Encodable {
  struct Frame: Encodable { let x, y, width, height: Double }
  let words: String
  let canChange, isCut: Bool
  let link: String?
  let frame: Frame?
}

private func firstPart(of words: String) -> String {
  var room = longestSelected
  return String(words.prefix { letter in room -= letter.utf16.count; return room >= 0 })
}

extension Selected {
  /// Without the spaces and empty lines at its ends: that's how the page knows them.
  var bare: String { words.trimmingCharacters(in: .whitespacesAndNewlines) }
  var said: Selection {
    let inner = stretch?.words ?? bare, isCut = inner.utf16.count > longestSelected
    return Selection(
      words: isCut ? firstPart(of: inner) : inner, canChange: canChange && !isCut, isCut: isCut, link: link,
      frame: frame.map { .init(x: $0.minX, y: $0.minY, width: $0.width, height: $0.height) })
  }
}

private func isBlank(_ words: String) -> Bool { words.allSatisfy(\.isWhitespace) }

func ask(_ element: AXUIElement, _ name: String, about what: CFTypeRef) -> CFTypeRef? {
  var answer: CFTypeRef?
  return AXUIElementCopyParameterizedAttributeValue(element, name as CFString, what, &answer) == .success ? answer : nil
}

func boxed(_ range: CFRange) -> AXValue? {
  var range = range
  return AXValueCreate(.cfRange, &range)
}

func rect(_ answer: CFTypeRef?) -> CGRect? {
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

func sides(of range: CFRange, in box: AXUIElement) -> Sides? {
  guard let count = read(box, kAXNumberOfCharactersAttribute) as? Int else { return nil }
  let start = max(0, range.location - sideLength), end = range.location + range.length, stop = min(count, end + sideLength)
  let read = { (from: Int, to: Int) in from < to ? words(in: CFRange(location: from, length: to - from), of: box) : "" }
  guard let before = read(start, range.location), let after = read(end, stop) else { return nil }
  return Sides(before: before, after: after)
}

/// Selects this much of the box, and looks if it really did. Some boxes say yes and do nothing.
func select(_ range: CFRange, in box: AXUIElement) -> Bool {
  guard let boxed = boxed(range), AXUIElementSetAttributeValue(box, kAXSelectedTextRangeAttribute as CFString, boxed) == .success else { return false }
  for _ in 0..<5 {
    if let now = selectedRange(of: box), now.location == range.location, now.length == range.length { return true }
    Thread.sleep(forTimeInterval: 0.02)
  }
  return false
}

/// `answer`: the words with what the app says about each of them. Not every browser says there that it's a link, so its parts are looked through too.
private func link(in words: String, of box: AXUIElement, saying answer: CFTypeRef?) -> String? {
  if let text = answer as? NSAttributedString, let its = link(in: text) { return its }
  var parts = [box], at = 0
  let until = Date(timeIntervalSinceNow: longestLinks)
  while at < parts.count, at < mostParts, Date() < until {
    let here = parts[at]
    at += 1
    AXUIElementSetMessagingTimeout(here, patience)
    if textOf(here, kAXRoleAttribute) == "AXLink", let name = [kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute].lazy.compactMap({ textOf(here, $0) }).first(where: { !isBlank($0) })?.trimmingCharacters(in: .whitespacesAndNewlines), words.contains(name) { return name }
    parts += read(here, kAXChildrenAttribute) as? [AXUIElement] ?? []
  }
  return nil
}

private func link(in text: NSAttributedString) -> String? {
  var its: String?
  text.enumerateAttributes(in: NSRange(location: 0, length: text.length)) { attributes, place, stop in
    guard attributes[.link] != nil || attributes[NSAttributedString.Key(kAXLinkTextAttribute.takeUnretainedValue() as String)] != nil else { return }
    its = text.attributedSubstring(from: place).string.trimmingCharacters(in: .whitespacesAndNewlines)
    stop.pointee = true
  }
  return its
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
      link: canChange ? link(in: words, of: focused, saying: range.flatMap(boxed).flatMap { ask(focused, kAXAttributedStringForRangeParameterizedAttribute, about: $0) }) : nil, sides: canChange ? range.flatMap { sides(of: $0, in: focused) } : nil)
  }
  // Browsers say it in their own way, and it's the page that knows, not what has the cursor.
  var element: AXUIElement? = focused
  for _ in 0..<stepsUp {
    guard let now = element else { return nil }
    if let marks = read(now, "AXSelectedTextMarkerRange"), let words = ask(now, "AXStringForTextMarkerRange", about: marks) as? String, !isBlank(words) {
      return Selected(
        element: now, words: words, range: nil, canChange: canChange, frame: rect(ask(now, "AXBoundsForTextMarkerRange", about: marks)),
        link: canChange ? link(in: words, of: focused, saying: ask(now, "AXAttributedStringForTextMarkerRange", about: marks)) : nil, marks: marks)
    }
    element = part(kAXParentAttribute, of: now)
  }
  return nil
}

/// With its paragraphs, if it's on a page they only read. What they can change is a box, and that knows its own lines.
func selected(in place: Place, by never: Never) -> Selected? {
  guard var its = selected(in: place.focused, isBox: place.cursor == .box) else { return nil }
  guard !its.canChange, let marks = its.marks ?? read(its.element, "AXSelectedTextMarkerRange"), let window = place.window.flatMap(frame(of:)) else { return its }
  its.stretch = Stretch(of: marks, saying: its.words, in: its.element, seenIn: window, by: never)
  return its
}

/// The same sentence can be there twice. So where it stands counts too: the place, or on a page its own mark or the same spot on the screen, or what's on both sides of it.
private func isThatOne(_ found: Selected, _ old: Selected) -> Bool {
  guard found.words == old.words else { return false }
  if let at = found.range, let was = old.range {
    // Somewhere else, it can be the same sentence in a copy of the same paragraph. So then it's looked for, and has to be there only once.
    return at.location == was.location
  }
  if let marks = found.marks, let were = old.marks, CFEqual(marks, were) { return true }
  if found.frame != nil || found.marks != nil { return found.frame != nil && found.frame == old.frame }
  // This app says nothing about where. Then the same words in the same box are as sure as it gets.
  return isSame(found.element, old.element)
}

/// Selects the same words again, if they're still there just as they were. Otherwise nothing is touched.
func isSelectedAgain(_ old: Selected, in now: Place) -> Bool {
  if let found = selected(in: now.focused, isBox: now.cursor == .box), isThatOne(found, old) { return true }
  guard let box = now.focused, var range = old.range else { return false }
  if words(in: range, of: box) != old.words {
    // Something was written or taken out in front of them. If they're there exactly once, with the same words beside them, it's them.
    // Without that, "Thank you." could be another one, that was always theirs.
    let count = read(box, kAXNumberOfCharactersAttribute) as? Int ?? .max
    guard count <= longestSearched, let was = old.sides, let all = textOf(box, kAXValueAttribute) as NSString? else { return false }
    let first = all.range(of: old.words), last = all.range(of: old.words, options: .backwards)
    guard first.location != NSNotFound, first.location == last.location else { return false }
    range = CFRange(location: first.location, length: first.length)
    guard let sides = sides(of: range, in: box) else { return false }
    let isSame = (!was.before.isEmpty && sides.before == was.before) || (!was.after.isEmpty && sides.after == was.after)
    guard isSame else { return false }
  }
  return select(range, in: box)
}

/// Whatever is put in takes the place of what's selected. When it isn't meant to, the cursor goes behind it first. Says whether nothing is in danger now.
func isBehindSelection(in now: Place) -> Bool {
  guard let found = selected(in: now.focused, isBox: now.cursor == .box), found.canChange else { return true }
  if let box = now.focused, let range = found.range, select(CFRange(location: range.location + range.length, length: 0), in: box) { return true }
  // A page doesn't always say where it is. The arrow goes to the end of what's selected, everywhere.
  guard press(CGKeyCode(kVK_RightArrow), with: []) else { return false }
  for _ in 0..<5 {
    Thread.sleep(forTimeInterval: 0.03)
    if selected(in: now.focused, isBox: now.cursor == .box) == nil { return true }
  }
  return false
}
