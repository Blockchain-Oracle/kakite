// What stands in the window someone is writing in, read for the one sentence they're about to sign. It starts at the cursor
// and goes outwards, so what they're answering comes first and the rest of the screen is only reached if there's little there.
// Nothing is kept here except which place it was, so their words can't land in another conversation.
import AppKit
@preconcurrency import ApplicationServices

struct Front: Encodable {
  enum State: String, Encodable { case whole, part, nothing, /* The app shows nobody what's in its window. */ closed }
  var state = State.nothing
  /// In reading order.
  var text = ""
  var title: String?
  /// The page's address without what comes after it.
  var site: String?
  var selected: String?
  /// What's already in the box they're in.
  var draft: String?
  var names: [String] = []
  /// With more than one box to write in, it's a form.
  var boxes: [FormBox] = []
}

private let longestLook: TimeInterval = 0.6
private let mostPieces = 900
private let mostLetters = 10_000
/// With this much around the cursor there's no need to go further out, where other people's messages are.
private let enough = 1_500
private let mostDraft = 2_000
/// Of a long document or a terminal: more of what comes before the cursor than after it.
private let mostBefore = 8_000
/// Longer than this and a picture's name is a description of the picture, not something somebody said.
private let longestPictureName = 40
private let mostSearched = 200

let webArea = "AXWebArea"
private let written: Set<String> = [kAXStaticTextRole, kAXTextAreaRole, kAXTextFieldRole, kAXComboBoxRole]
private let boxes: Set<String> = [kAXTextAreaRole, kAXTextFieldRole, kAXComboBoxRole]
/// Things to press. What they say isn't something anyone wrote to them.
private let passedBy: Set<String> = [
  kAXButtonRole, kAXMenuBarRole, kAXMenuRole, kAXMenuButtonRole, kAXPopUpButtonRole, kAXToolbarRole, kAXScrollBarRole, kAXRadioButtonRole,
  kAXCheckBoxRole, kAXSliderRole, kAXIncrementorRole, kAXSplitterRole, kAXBusyIndicatorRole, kAXProgressIndicatorRole,
]
/// Browsers say it at the end of the window's title, in the language they're in. Safari doesn't say it anywhere.
private let privateWindow = try! NSRegularExpression(pattern: "incognito|inprivate|private browsing|inc[oó]gnito|navegaci[oó]n privada|navigation priv[eé]e|navega[cç][aã]o (privada|an[oô]nima)|\\(private\\)", options: .caseInsensitive)

/// All that's asked of one piece of a window, in one question.
struct Piece {
  let role: String
  let subrole: String?
  let value: String?
  let title: String?
  let description: String?
  let inside: [AXUIElement]
  var isSecret: Bool { subrole == kAXSecureTextFieldSubrole }
}

private let questions = [kAXRoleAttribute, kAXSubroleAttribute, kAXValueAttribute, kAXTitleAttribute, kAXDescriptionAttribute, kAXVisibleChildrenAttribute, kAXChildrenAttribute]

func look(at element: AXUIElement) -> Piece? {
  AXUIElementSetMessagingTimeout(element, patience)
  var answers: CFArray?
  guard AXUIElementCopyMultipleAttributeValues(element, questions as CFArray, [], &answers) == .success, let all = answers as? [AnyObject], all.count == questions.count,
    let role = all[0] as? String
  else { return nil }
  let shown = all[5] as? [AXUIElement] ?? []
  return Piece(
    role: role, subrole: all[1] as? String, value: all[2] as? String, title: all[3] as? String, description: all[4] as? String,
    inside: shown.isEmpty ? all[6] as? [AXUIElement] ?? [] : shown)
}

private func frame(of element: AXUIElement) -> CGRect? {
  var place = CGPoint.zero
  var size = CGSize.zero
  guard let at = read(element, kAXPositionAttribute), CFGetTypeID(at) == AXValueGetTypeID(), AXValueGetValue(at as! AXValue, .cgPoint, &place),
    let big = read(element, kAXSizeAttribute), CFGetTypeID(big) == AXValueGetTypeID(), AXValueGetValue(big as! AXValue, .cgSize, &size),
    size.width > 0
  else { return nil }
  return CGRect(origin: place, size: size)
}

func parent(of element: AXUIElement) -> AXUIElement? {
  guard let found = read(element, kAXParentAttribute), CFGetTypeID(found) == AXUIElementGetTypeID() else { return nil }
  return (found as! AXUIElement)
}

/// Reads for a moment, and knows whether it had to stop before the end.
private final class Reader {
  private let until = Date(timeIntervalSinceNow: longestLook)
  private var pieces = 0
  private var letters = 0
  private(set) var isCut = false
  private(set) var site: String?

  private func mayGoOn() -> Bool {
    if pieces < mostPieces, letters < mostLetters, Date() < until { return true }
    isCut = true
    return false
  }

  private func add(_ text: String?, backwards: Bool, to found: inout [String]) {
    guard let text = text?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return }
    let room = mostLetters - letters
    if text.count > room { isCut = true }
    let kept = backwards ? String(text.suffix(room)) : String(text.prefix(room))
    letters += kept.count
    found.append(kept)
  }

  private func note(_ element: AXUIElement, _ role: String) {
    guard role == webArea, let address = read(element, kAXURLAttribute) as? URL, address.scheme?.hasPrefix("http") == true else { return }
    // The outermost page is the one they know they're on.
    site = address.host()
  }

  /// Each branch to its end before the next. Backwards starts with the last one, which is nearest to the cursor.
  /// True for a piece of a line: a bold word or a link cuts a sentence into three of them.
  @discardableResult func words(in element: AXUIElement, backwards: Bool = false, to found: inout [String]) -> Bool {
    guard mayGoOn() else { return false }
    pieces += 1
    guard let piece = look(at: element), !piece.isSecret, !passedBy.contains(piece.role) else { return false }
    if site == nil { note(element, piece.role) }
    let before = found.count
    if written.contains(piece.role) {
      add(piece.value ?? piece.title ?? piece.description, backwards: backwards, to: &found)
      return piece.role == kAXStaticTextRole && found.count > before
    }
    if piece.role == kAXImageRole {
      if let name = piece.description, name.count <= longestPictureName { add(name, backwards: backwards, to: &found) }
      return found.count > before
    }
    var isInLine = false
    for next in backwards ? piece.inside.reversed() : piece.inside {
      let isPiece = words(in: next, backwards: backwards, to: &found)
      if isPiece, isInLine {
        let last = found.removeLast()
        let earlier = found.removeLast()
        found.append(backwards ? "\(last) \(earlier)" : "\(earlier) \(last)")
      }
      isInLine = isPiece
    }
    // Some apps say a whole message in the name of its bubble and nothing inside it.
    if found.count == before { add(piece.description, backwards: backwards, to: &found) }
    return piece.role == "AXLink" && found.count == before + 1
  }

  /// What stands above and below the box, level by level. A list of other conversations is beside it, so that's never read.
  func around(_ box: AXUIElement) -> String {
    let column = frame(of: box)
    func isInColumn(_ element: AXUIElement) -> Bool {
      guard let column, let its = frame(of: element) else { return true }
      return min(column.maxX, its.maxX) - max(column.minX, its.minX) >= min(column.width, its.width) / 2
    }
    var above: [String] = []
    var below: [String] = []
    var child = box
    while letters < enough, mayGoOn(), let outer = parent(of: child), let piece = look(at: outer), piece.role != kAXApplicationRole {
      note(outer, piece.role)
      if let at = piece.inside.firstIndex(where: { CFEqual($0, child) }) {
        for next in piece.inside[..<at].reversed() where isInColumn(next) { words(in: next, backwards: true, to: &above) }
        for next in piece.inside[(at + 1)...] where isInColumn(next) { words(in: next, to: &below) }
      }
      child = outer
    }
    return (above.reversed() + below).joined(separator: "\n")
  }

  /// With no box to start from: the biggest page or text in the window, or all of it.
  func biggest(in window: AXUIElement) -> AXUIElement {
    var waiting = [window]
    var seen = 0
    var best = (area: CGFloat(0), element: window)
    while seen < waiting.count, seen < mostSearched, mayGoOn() {
      let element = waiting[seen]
      seen += 1
      guard let piece = look(at: element) else { continue }
      if piece.role == webArea || piece.role == kAXTextAreaRole {
        let area = frame(of: element).map { $0.width * $0.height } ?? 0
        if area > best.area { best = (area, element) }
      } else if !passedBy.contains(piece.role) {
        waiting += piece.inside
      }
    }
    return best.element
  }
}

func biggestPage(in window: AXUIElement) -> AXUIElement { Reader().biggest(in: window) }

/* ---- Which place it was ---- */

struct Held {
  let app: pid_t
  let window: AXUIElement
  let title: String
  let box: AXUIElement?
  let label: String
}
/// Only touched on `line`.
private nonisolated(unsafe) var held: Held?

/// The same window with the same page in it, whichever box they're in. Only on `line`.
func isSameWindow(in app: pid_t) -> Bool {
  guard let was = held, was.app == app, let now = hold(in: app) else { return false }
  return CFEqual(was.window, now.window) && withoutCounts(was.title) == withoutCounts(now.title)
}

private func windowInFront(of app: pid_t) -> AXUIElement? {
  let owner = AXUIElementCreateApplication(app)
  AXUIElementSetMessagingTimeout(owner, patience)
  for name in [kAXFocusedWindowAttribute, kAXMainWindowAttribute] {
    if let found = read(owner, name), CFGetTypeID(found) == AXUIElementGetTypeID() { return (found as! AXUIElement) }
  }
  return (read(owner, kAXWindowsAttribute) as? [AXUIElement])?.first
}

private func hold(in app: pid_t) -> Held? {
  guard let window = windowInFront(of: app) else { return nil }
  AXUIElementSetMessagingTimeout(window, patience)
  let focused = focusedBox(in: app)
  let box = focused.flatMap { boxes.contains(textOf($0, kAXRoleAttribute) ?? "") ? $0 : nil }
  let label = box.map { found in [kAXTitleAttribute, kAXDescriptionAttribute, kAXPlaceholderValueAttribute].compactMap { textOf(found, $0) }.joined(separator: " ") }
  return Held(app: app, window: window, title: textOf(window, kAXTitleAttribute) ?? "", box: box, label: label ?? "")
}

/// "(3) Sam" and "(4) Sam" are the same conversation.
func withoutCounts(_ title: String) -> String {
  title.replacingOccurrences(of: "\\(?\\d+\\)?(\\s+new\\s+\\p{L}+)?", with: "", options: .regularExpression).trimmingCharacters(in: .whitespaces)
}

enum SamePlace: String, Encodable { case same, other, unknown }

/// Whether they're still where they were when it was read. Another chat in the same app is another place.
func samePlace(in app: pid_t) -> SamePlace {
  line.sync {
    guard let was = held, was.app == app, let now = hold(in: app) else { return .unknown }
    guard CFEqual(was.window, now.window), withoutCounts(was.title) == withoutCounts(now.title) else { return .other }
    // They weren't in a box yet, and have gone into one since.
    guard let box = was.box else { return .same }
    guard let nowBox = now.box else { return .other }
    return CFEqual(box, nowBox) || (!was.label.isEmpty && was.label == now.label) ? .same : .other
  }
}

/* ---- What it says ---- */

/// A long document or a terminal: what's nearest to the cursor.
private func near(_ box: AXUIElement, in value: String) -> String {
  let all = value as NSString
  var range = CFRange(location: all.length, length: 0)
  if let selected = read(box, kAXSelectedTextRangeAttribute), CFGetTypeID(selected) == AXValueGetTypeID() { AXValueGetValue(selected as! AXValue, .cfRange, &range) }
  let from = max(0, min(range.location, all.length) - mostBefore)
  let part = NSRange(location: from, length: min(mostLetters, all.length - from))
  return all.substring(with: all.rangeOfComposedCharacterSequences(for: part))
}

/// Everything after finding out where they are.
func read(at place: Held, focused: AXUIElement?) -> Front {
  let end = NSRange(place.title.startIndex..., in: place.title)
  if privateWindow.firstMatch(in: place.title, range: end) != nil { return Front() }
  let reader = Reader()
  var front = Front(title: place.title.isEmpty ? nil : place.title)
  if let box = place.box {
    let value = textOf(box, kAXValueAttribute) ?? ""
    if value.count > mostDraft {
      front.text = near(box, in: value)
      front.state = .part
    } else {
      front.draft = value.isEmpty ? nil : value
      front.text = reader.around(box)
    }
  } else {
    var found: [String] = []
    let page = focused.flatMap { textOf($0, kAXRoleAttribute) == webArea ? $0 : nil }
    reader.words(in: page ?? reader.biggest(in: place.window), to: &found)
    front.text = found.joined(separator: "\n")
  }
  front.site = reader.site
  front.selected = focused.flatMap { textOf($0, kAXSelectedTextAttribute) }.flatMap { $0.isEmpty ? nil : String($0.prefix(mostLetters)) }
  if front.text.isEmpty { front.text = front.selected ?? "" }
  if front.state == .nothing { front.state = !front.text.isEmpty ? (reader.isCut ? .part : .whole) : place.box == nil ? .closed : .nothing }
  return front
}

func front(of app: pid_t) -> Front {
  var front = line.sync { () -> Front in
    held = nil
    forgetForm()
    guard let place = hold(in: app) else { return Front() }
    let focused = focusedBox(in: app)
    if let focused, textOf(focused, kAXSubroleAttribute) == kAXSecureTextFieldSubrole { return Front() }
    held = place
    var front = read(at: place, focused: focused)
    // An empty front is a window nobody may look into. A page with nothing but boxes still says what they're for.
    if front.title != nil || !front.text.isEmpty { front.boxes = form(around: focused, in: place.window) }
    return front
  }
  front.names = names(in: front.text)
  return front
}
