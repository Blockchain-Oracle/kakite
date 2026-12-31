// What's in the window somebody signs about: every piece of it, its words and where it is. It's read when they ask about it, and only then.
// Which pieces those were is remembered while Kakite is there, to find them again and draw on them. Their words aren't.
import AppKit
@preconcurrency import ApplicationServices

private let longestLook: TimeInterval = 1.4
/// An app made of web pages only builds one when it's asked, and until then there's a big hole where it goes. This much of the window.
private let wakesWithin: TimeInterval = 2.4, asksAgain: TimeInterval = 0.2, bigHole: CGFloat = 0.3
private let mostAsked = 4_000, mostPieces = 600, mostLetters = 11_000, deepest = 140
/// Of the text in one box: what's in view, and as much around it as fits in this.
private let longestBox = 6_000
/// Of the name of a button or a heading.
private let longestName = 300, mostInName = 40, mostInBox = 200
/// Smaller pictures without a name are decoration.
private let smallestPicture: CGFloat = 80
/// Two parts of a sentence stand on the same line, give or take this.
private let sameLine: CGFloat = 2

/* ---- where Kakite never looks ---- */

struct Never: Decodable {
  let apps: [String]
  /// "example.com" is also "www.example.com".
  let sites: [String]
  /// In the name of a site: "bank".
  let siteWords: [String]
  /// In the name of a window: "(Incognito)".
  let windowWords: [String]
  /// Apps that say themselves that they're about money.
  let money: Bool
  /// Taken off the list again, apps and sites.
  let allowed: [String]
}

/// Why it isn't looked at.
struct LeftOut: Encodable {
  enum Kind: String, Encodable { case app, site, window }
  let kind: Kind, id: String
  enum CodingKeys: String, CodingKey { case kind = "is", id }
}

private func isOf(_ site: String, _ all: [String]) -> Bool { all.contains { site == $0 || site.hasSuffix(".\($0)") } }

/// Nil: look.
func leftOut(app: pid_t, by never: Never) -> LeftOut? {
  guard let running = NSRunningApplication(processIdentifier: app), let id = running.bundleIdentifier, !never.allowed.contains(id) else { return nil }
  if never.apps.contains(id) { return LeftOut(kind: .app, id: id) }
  let kind = running.bundleURL.flatMap(Bundle.init(url:))?.object(forInfoDictionaryKey: "LSApplicationCategoryType") as? String
  return never.money && kind == "public.app-category.finance" ? LeftOut(kind: .app, id: id) : nil
}
func leftOut(site: String?, by never: Never) -> LeftOut? {
  guard let site = site?.lowercased(), !isOf(site, never.allowed) else { return nil }
  return isOf(site, never.sites) || never.siteWords.contains(where: site.contains) ? LeftOut(kind: .site, id: site) : nil
}

func leftOut(window title: String, by never: Never) -> LeftOut? { never.windowWords.first(where: title.contains).map { LeftOut(kind: .window, id: $0) } }
/// All of it, for the place they're in. What's in the window itself is looked at while it's read.
func leftOut(_ place: Place, by never: Never) -> LeftOut? {
  leftOut(app: place.app, by: never) ?? leftOut(window: place.title, by: never) ?? leftOut(site: site(around: place.focused), by: never)
}

/// Then an address that can't be read may be anywhere, also at a bank. In every other app a page is a part of the app.
func isBrowser(_ app: pid_t) -> Bool {
  guard let its = NSRunningApplication(processIdentifier: app)?.bundleURL?.standardizedFileURL, let web = URL(string: "https://example.com") else { return false }
  return NSWorkspace.shared.urlsForApplications(toOpen: web).contains { $0.standardizedFileURL == its }
}

private let page = "AXWebArea"
private func address(of page: AXUIElement) -> URL? { read(page, kAXURLAttribute) as? URL }
private func site(of page: AXUIElement) -> String? { address(of: page)?.host() }
/// The page something is in. Found by going up from it, so nothing else is read.
func site(around element: AXUIElement?) -> String? { outerPage(around: element)?.host() }
func outerPage(around element: AXUIElement?) -> URL? {
  var now = element, found: URL?
  for _ in 0..<deepest {
    guard let here = now else { break }
    // The outermost one is the page they know they're on.
    if textOf(here, kAXRoleAttribute) == page, let its = address(of: here), its.host() != nil { found = its }
    now = part(kAXParentAttribute, of: here)
  }
  return found
}

/* ---- one piece ---- */

struct Seen {
  struct Part { let element: AXUIElement; let words: String }
  var parts: [Part]
  var kind: String?
  /// What's in a box, or how a switch stands.
  var now: String?
  var label: String?
  /// On the screen, from the top left. Nil when they'd have to scroll to it.
  var frame: CGRect?
  /// Which paragraph it's a part of.
  let block: Int
  var words: String { label ?? parts.map(\.words).joined() }
}

struct Look: Encodable {
  struct Piece: Encodable {
    let words: String
    let kind: String?
    let now: String?
    let at: [Double]?
    enum CodingKeys: String, CodingKey { case words, kind = "is", now, at }
  }
  struct Points: Encodable { let by: String; let pieces: [Int] }
  /// Which look this was. The number of a piece only means something in its own list.
  var list = 0
  /// The app or the site they told Kakite never to look at.
  var leftOut: LeftOut?
  /// Where the window is on the screen: x, y, width, height.
  var frame: [Double]?
  var title: String?
  var pieces: [Piece] = []
  var isCut = false
  var points: Points?
  /// In a browser: where the page they're on is from. Never its whole address.
  var site: String?
}

private let questions = [kAXRoleAttribute, kAXSubroleAttribute, kAXValueAttribute, kAXTitleAttribute, kAXDescriptionAttribute, kAXPositionAttribute, kAXSizeAttribute, kAXChildrenAttribute, kAXSelectedAttribute]

private struct Element {
  let role: String, subrole: String?
  let value: AnyObject?
  let title: String?, about: String?
  let frame: CGRect?
  let inside: [AXUIElement]
  let isSelected: Bool
  var name: String? { [title, about].compactMap { $0?.trimmed }.first { !$0.isEmpty } }
}

extension String { var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) } }

private func frame(at: AnyObject?, size: AnyObject?) -> CGRect? {
  var origin = CGPoint.zero, wide = CGSize.zero
  guard let at, let size, CFGetTypeID(at) == AXValueGetTypeID(), CFGetTypeID(size) == AXValueGetTypeID(), AXValueGetValue(at as! AXValue, .cgPoint, &origin), AXValueGetValue(size as! AXValue, .cgSize, &wide) else { return nil }
  return CGRect(origin: origin, size: wide)
}
func frame(of element: AXUIElement) -> CGRect? { frame(at: read(element, kAXPositionAttribute), size: read(element, kAXSizeAttribute)) }

/// All of it in one question, because each question is a trip to the other app and back.
private func ask(_ element: AXUIElement) -> Element? {
  AXUIElementSetMessagingTimeout(element, patience)
  var answers: CFArray?
  guard AXUIElementCopyMultipleAttributeValues(element, questions as CFArray, [], &answers) == .success, let all = answers as? [AnyObject], all.count == questions.count, let role = all[0] as? String else { return nil }
  return Element(role: role, subrole: all[1] as? String, value: all[2], title: all[3] as? String, about: all[4] as? String, frame: frame(at: all[5], size: all[6]), inside: all[7] as? [AXUIElement] ?? [], isSelected: all[8] as? Bool ?? false)
}

/// What it's called to the brain. What isn't here is words, or something with other things in it.
private let kinds: [String: String] = [
  kAXButtonRole: "button", "AXLink": "link", kAXMenuButtonRole: "button", kAXPopUpButtonRole: "choice", kAXCheckBoxRole: "checkbox", kAXRadioButtonRole: "option",
  "AXHeading": "heading", kAXSliderRole: "slider", kAXProgressIndicatorRole: "progress", kAXIncrementorRole: "number", kAXDisclosureTriangleRole: "button", kAXMenuItemRole: "menu item", "AXTab": "tab",
]
private let boxes: Set<String> = [kAXTextFieldRole, kAXTextAreaRole, kAXComboBoxRole]
private let passedBy: Set<String> = [kAXScrollBarRole, kAXMenuBarRole, kAXSplitterRole, kAXGrowAreaRole, kAXBusyIndicatorRole, kAXRulerRole]
private let ofTheWindow: Set<String> = [kAXCloseButtonSubrole, kAXMinimizeButtonSubrole, kAXZoomButtonSubrole, kAXFullScreenButtonSubrole]
private let clips: Set<String> = [kAXScrollAreaRole, page]
/// "1." belongs to its line. A dot in front of it says nothing.
private let marker = "AXListMarker", dots: Set<String> = ["•", "◦", "▪", "‣", "·", "-", "–"]
private let manyRows: Set<String> = [kAXTableRole, kAXOutlineRole, kAXListRole]

private func isInView(_ frame: CGRect, _ clip: CGRect) -> Bool {
  let shown = frame.intersection(clip)
  return !shown.isNull && shown.width > 1 && shown.height >= min(16, frame.height / 2)
}

private func spaced(_ words: String, after last: String?) -> String {
  guard let end = last?.last, let start = words.first, !end.isWhitespace, !start.isWhitespace, !start.isPunctuation else { return words }
  return " " + words
}

/// All the words under these, in order, and how many questions that took.
func texts(under elements: [AXUIElement], atMost most: Int) -> ([Seen.Part], Int) {
  var parts: [Seen.Part] = [], count = 0, waiting = Array(elements.reversed())
  while let next = waiting.popLast(), count < most {
    count += 1
    guard let it = ask(next) else { continue }
    if it.role == kAXStaticTextRole, let words = it.value as? String ?? it.name { parts.append(.init(element: next, words: spaced(words, after: parts.last?.words))) } else { waiting += it.inside.reversed() }
  }
  return (parts, count)
}

private final class Looker {
  /// A part that's out of sight waits until everything in sight has been read.
  enum Found { case piece(Seen), later(AXUIElement, block: Int, far: CGFloat) }
  private(set) var isCut = false
  /// The page they're on turned out to be one that's left out.
  private(set) var leftOutSite: LeftOut?
  private(set) var hasHole = false
  /// A page that didn't say where it's from.
  private(set) var isUnsure = false
  private(set) var hasPage = false
  /// Of the first big page: that's the one they know they're on.
  private(set) var site: String?
  private let never: Never, until: Date, window: CGRect
  private var asked = 0, letters = 0, pieces = 0, blocks = 0

  /// In a browser, what isn't on the page is the browser's own: a box up there looks something up.
  private let isBrowser: Bool

  init(window: CGRect, never: Never, isBrowser: Bool = false) { self.window = window; self.never = never; self.isBrowser = isBrowser; until = Date(timeIntervalSinceNow: longestLook) }

  private func mayGoOn() -> Bool {
    if leftOutSite != nil { return false }
    if asked < mostAsked, letters < mostLetters, pieces < mostPieces, Date() < until { return true }
    isCut = true
    return false
  }

  func all(in element: AXUIElement) -> [Seen] {
    var found: [Found] = []
    read(element, Way(clip: window), into: &found)
    // The nearest first: what comes right after what they see matters more than what's far down.
    let waiting = found.enumerated().compactMap { at, one -> (Int, AXUIElement, Int, CGFloat)? in if case let .later(element, block, far) = one { (at, element, block, far) } else { nil } }
    var further: [Int: [Found]] = [:]
    for (at, element, block, _) in waiting.sorted(by: { $0.3 < $1.3 }) {
      var more: [Found] = []
      read(element, Way(clip: nil, block: block, isPage: true), into: &more)
      further[at] = more
    }
    return found.enumerated().flatMap { at, one -> [Found] in if case .later = one { further[at] ?? [] } else { [one] } }.compactMap { if case let .piece(seen) = $0 { seen } else { nil } }
  }

  /// How it got there.
  private struct Way {
    /// Nil once it's out of sight.
    var clip: CGRect?
    var block = 0
    var isPage = false
    /// In the bar at the top of the window.
    var isBar = false
    var isSelected = false
    var depth = 0
  }

  private func read(_ element: AXUIElement, _ way: Way, into found: inout [Found]) {
    guard way.depth < deepest, mayGoOn() else { return }
    asked += 1
    guard let it = ask(element), !passedBy.contains(it.role), !(it.subrole.map(ofTheWindow.contains) ?? false) else { return }
    if it.role == page {
      // Every page there, also one inside another or beside it. A small one, such as a button to pay with, is only passed by.
      let isBig = it.frame.map { $0.width * $0.height > window.width * window.height * bigHole } ?? true, its = address(of: element)
      if let why = leftOut(site: its?.host(), by: never) { if isBig { leftOutSite = why }; return }
      if its == nil, isBig { isUnsure = true }
      if isBig, site == nil { site = its?.host() }
    }
    if it.role == page { if it.inside.isEmpty { hasHole = true } else { hasPage = true } }
    let hasSize = it.frame.map { $0.width > 0 && $0.height > 0 } ?? false
    if let clip = way.clip, let frame = it.frame, hasSize, !isInView(frame, clip) {
      return found.append(.later(element, block: way.block, far: max(clip.minY - frame.maxY, frame.minY - clip.maxY, 0)))
    }
    let shown = way.clip != nil && hasSize ? it.frame : nil
    func piece(_ parts: [Seen.Part], _ kind: String? = nil, now: String? = nil, label: String? = nil, block: Int? = nil) {
      add(Seen(parts: parts, kind: kind ?? (way.isSelected ? "selected" : nil), now: now, label: label, frame: shown, block: block ?? newBlock()), isPage: way.isPage, to: &found)
    }

    if it.role == kAXStaticTextRole || it.role == marker {
      let words = (it.value as? String).flatMap { $0.isEmpty ? nil : $0 } ?? it.name ?? ""
      return it.role == marker && dots.contains(words.trimmed) ? () : piece([.init(element: element, words: words)], block: way.block)
    }
    if boxes.contains(it.role) { return piece([.init(element: element, words: "")], it.subrole == kAXSecureTextFieldSubrole ? "password box" : it.subrole == kAXSearchFieldSubrole || isBrowser && way.isBar && !way.isPage ? "search box" : "box", now: inBox(element, it), label: label(of: element, it)) }
    if it.role == kAXImageRole {
      guard it.name != nil || (it.frame.map { min($0.width, $0.height) >= smallestPicture } ?? false) else { return }
      return piece([.init(element: element, words: "")], "picture", label: String((it.name ?? "").prefix(longestName)))
    }
    if let kind = kinds[it.role] {
      let below = it.name == nil || kind == "heading" || kind == "link" ? inName(it.inside) : [], isNamed = below.contains { !$0.words.trimmed.isEmpty }
      // A heading or a row that's a button can have a whole card in it. Then its name says enough.
      return piece(isNamed ? below : [.init(element: element, words: "")], kind, now: state(it), label: isNamed ? nil : String((it.name ?? "").prefix(longestName)), block: kind == "link" ? way.block : nil)
    }

    var next = way
    next.depth += 1
    if it.role == page { next.isPage = true }
    if it.role == kAXToolbarRole { next.isBar = true }
    if clips.contains(it.role), let clip = way.clip, let frame = it.frame, hasSize { next.clip = clip.intersection(frame) }
    if it.isSelected, it.role == kAXRowRole || it.role == kAXCellRole { next.isSelected = true }
    // Bold words are a part of their sentence. Everything else starts something new.
    if !(it.subrole?.contains("Style") ?? false) { next.block = newBlock() }
    let before = found.count
    for one in inside(element, it) { read(one, next, into: &found) }
    if it.inside.isEmpty, let frame = it.frame, frame.width * frame.height > window.width * window.height * bigHole { hasHole = true }
    // Some apps say a whole message in the name of its bubble, and nothing inside it.
    if found.count == before, let words = it.name ?? (it.value as? String)?.trimmed, !words.isEmpty { piece([.init(element: element, words: "")], label: words) }
  }

  private func newBlock() -> Int { blocks += 1; return blocks }

  /// A list can have thousands of rows. The app knows which ones are in sight.
  private func inside(_ element: AXUIElement, _ it: Element) -> [AXUIElement] {
    guard manyRows.contains(it.role) else { return it.inside }
    for (name, all) in [(kAXVisibleRowsAttribute, kAXRowsAttribute), (kAXVisibleChildrenAttribute, kAXChildrenAttribute)] {
      guard let rows = KakiteMac.read(element, name) as? [AXUIElement], !rows.isEmpty else { continue }
      if let all = KakiteMac.read(element, all) as? [AXUIElement], rows.count < all.count { isCut = true }
      return rows
    }
    return it.inside
  }

  private func label(of box: AXUIElement, _ it: Element) -> String {
    let beside = it.name ?? part(kAXTitleUIElementAttribute, of: box).flatMap { textOf($0, kAXValueAttribute) ?? textOf($0, kAXTitleAttribute) }
    let words = String((beside ?? textOf(box, kAXPlaceholderValueAttribute) ?? "").trimmed.prefix(longestName))
    return KakiteMac.read(box, "AXRequired") as? Bool == true && !words.contains("*") ? "\(words) (required)" : words
  }

  /// Never of a password.
  private func inBox(_ box: AXUIElement, _ it: Element) -> String? {
    guard it.subrole != kAXSecureTextFieldSubrole else { return nil }
    let all = it.value as? String ?? "", count = all.utf16.count
    guard count > longestBox else { return all }
    isCut = true
    var shown = CFRange()
    let isKnown = KakiteMac.read(box, kAXVisibleCharacterRangeAttribute).map { CFGetTypeID($0) == AXValueGetTypeID() && AXValueGetValue($0 as! AXValue, .cfRange, &shown) } ?? false
    let start = isKnown ? min(count - longestBox, max(0, shown.location - max(0, longestBox - shown.length) / 2)) : 0
    return (all as NSString).substring(with: (all as NSString).rangeOfComposedCharacterSequences(for: NSRange(location: start, length: longestBox)))
  }

  private func state(_ it: Element) -> String? {
    switch it.role {
    case kAXCheckBoxRole, kAXRadioButtonRole: return (it.value as? NSNumber).map { $0.intValue == 0 ? "off" : "on" }
    case kAXPopUpButtonRole: return it.value as? String
    case kAXSliderRole, kAXProgressIndicatorRole, kAXIncrementorRole: return (it.value as? NSNumber).map { String(format: "%g", $0.doubleValue) } ?? it.value as? String
    default: return nil
    }
  }

  /// The words of a heading, a link or a button without a name.
  private func inName(_ elements: [AXUIElement]) -> [Seen.Part] {
    let (parts, count) = texts(under: elements, atMost: mostInName)
    asked += count
    return parts
  }

  private func add(_ new: Seen, isPage: Bool, to found: inout [Found]) {
    let isText = new.kind == nil || new.kind == "selected", words = new.words
    guard !words.trimmed.isEmpty || !isText || new.now != nil else { return }
    letters += words.utf16.count + (new.now?.utf16.count ?? 0)
    // A bold word or a link cuts a sentence into three. Here it becomes one again.
    if isPage, isText || new.kind == "link", case .piece(var last)? = found.last, last.block == new.block, last.now == nil, last.label == nil, new.label == nil, isText || last.kind != "link", [nil, "selected", "link"].contains(last.kind),
      last.frame == nil && new.frame == nil || (last.frame.flatMap { a in new.frame.map { $0.minY < a.maxY - sameLine && $0.maxY > a.minY + sameLine } } ?? false) {
      last.parts += new.parts.enumerated().map { at, part in at == 0 ? .init(element: part.element, words: spaced(part.words, after: last.parts.last?.words)) : part }
      if last.kind == "link" { last.kind = nil }
      last.frame = last.frame.flatMap { a in new.frame.map(a.union) }
      found[found.count - 1] = .piece(last)
      return
    }
    pieces += 1
    found.append(.piece(new))
  }
}

/* ---- the window they're signing about ---- */

/// What was seen, to draw on it. Only touched on `line`.
nonisolated(unsafe) var seen: [Seen] = []
/// Which look that was, and where. Somebody can sign about their screen while an app is being used, and then the same number is another button.
nonisolated(unsafe) private(set) var seenList = 0, seenIn: Place?

struct LookAt: Decodable {
  let never: Never
  /// What's in the app's own menu at the top goes along, when the window itself had nothing that fits.
  var menus: Bool?
  /// Where the mouse was, if it wasn't on Kakite itself.
  let mouse: [Double]?
  /// What they drew round.
  let ring: [Double]?
}

private func box(_ all: [Double]) -> CGRect? { all.count == 4 ? CGRect(x: all[0], y: all[1], width: all[2], height: all[3]) : nil }
func list(_ frame: CGRect) -> [Double] { [frame.minX, frame.minY, frame.width, frame.height].map { (Double($0) * 10).rounded() / 10 } }

func look(_ asked: LookAt) -> Look {
  line.sync {
    // What's drawn there stays until there's an answer, so what it's drawn on isn't forgotten yet.
    seen = []
    seenList += 1
    seenIn = held
    guard let held, let window = held.window, let its = frame(of: window) else { return Look(list: seenList) }
    if let why = leftOut(held, by: asked.never) { return Look(list: seenList, leftOut: why) }
    let isBrowser = isBrowser(held.app), end = Date(timeIntervalSinceNow: wakesWithin)
    while true {
      let looker = Looker(window: its, never: asked.never, isBrowser: isBrowser), found = looker.all(in: window)
      if let why = looker.leftOutSite { return Look(list: seenList, leftOut: why) }
      let isUnsure = isBrowser && (looker.isUnsure || looker.hasHole && !looker.hasPage)
      if isUnsure || looker.hasHole && !looker.hasPage, Date() < end { Thread.sleep(forTimeInterval: asksAgain); continue }
      // Nobody can say if it's a page that's left out. So nothing of it goes anywhere, unless they show it themselves.
      if isUnsure { return Look(list: seenList) }
      seen = found + (asked.menus == true ? menus(of: held.app, onlyShort: isBrowser) : [])
      var look = said(seen, in: its, called: textOf(window, kAXTitleAttribute) ?? held.title, isCut: looker.isCut, asked)
      if isBrowser { look.site = looker.site }
      return look
    }
  }
}

private let mostMenus = 220
/// "File > New event", without opening anything. Never the first menu: that's the Mac's own, with Shut Down and Log Out in it. Nothing that opens another menu, and nothing that's switched off.
/// `onlyShort`: a browser has every page they've been to in there, so only what has a key of its own.
private func menus(of app: pid_t, onlyShort: Bool) -> [Seen] {
  func inside(_ element: AXUIElement) -> [AXUIElement] { read(element, kAXChildrenAttribute) as? [AXUIElement] ?? [] }
  guard let bar = part(kAXMenuBarAttribute, of: AXUIElementCreateApplication(app)) else { return [] }
  var found: [Seen] = []
  for top in inside(bar).dropFirst() {
    guard let name = textOf(top, kAXTitleAttribute), let menu = inside(top).first else { continue }
    for item in inside(menu) where found.count < mostMenus {
      guard let its = textOf(item, kAXTitleAttribute)?.trimmed, !its.isEmpty, read(item, kAXEnabledAttribute) as? Bool == true, inside(item).isEmpty else { continue }
      if onlyShort, (textOf(item, kAXMenuItemCmdCharAttribute) ?? "").isEmpty { continue }
      found.append(Seen(parts: [.init(element: item, words: "")], kind: "menu item", label: "\(name) > \(its)", frame: nil, block: 0))
    }
  }
  return found
}

/// Every word that stands in a window now, to see if something got there. Nil: it's one that isn't looked at.
func words(in window: AXUIElement, by never: Never) -> [Seen]? {
  guard let its = frame(of: window) else { return [] }
  let looker = Looker(window: its, never: never), found = looker.all(in: window)
  return looker.leftOutSite == nil ? found : nil
}

/// The window they're in, as it is now: is it one that's left out, and what is it called? Nothing that's read for this is kept.
func whatIsThere(by never: Never) -> (leftOut: LeftOut?, title: String, isSure: Bool) {
  line.sync {
    guard let held, let window = held.window, let its = frame(of: window) else { return (nil, "", false) }
    let title = textOf(window, kAXTitleAttribute) ?? ""
    if let why = leftOut(app: held.app, by: never) ?? leftOut(window: title, by: never) { return (why, title, true) }
    let looker = Looker(window: its, never: never)
    _ = looker.all(in: window)
    return (looker.leftOutSite, title, !(isBrowser(held.app) && (looker.isUnsure || !looker.hasPage)))
  }
}

private func said(_ found: [Seen], in window: CGRect, called title: String, isCut: Bool, _ asked: LookAt) -> Look {
  let pieces = found.map { one in Look.Piece(words: one.words.trimmed, kind: one.kind, now: one.now, at: one.frame.map { list($0.offsetBy(dx: -window.minX, dy: -window.minY)) }) }
  var look = Look(list: seenList, frame: list(window), title: title.isEmpty ? nil : String(title.prefix(longestName)), pieces: pieces, isCut: isCut)
  if let ring = asked.ring.flatMap(box) {
    let inside = found.indices.filter { at in found[at].frame.map { covers(ring, $0) } ?? false }
    // A small ring inside a long paragraph.
    let round = inside.isEmpty ? smallest(in: found) { $0.contains(CGPoint(x: ring.midX, y: ring.midY)) }.map { [$0] } ?? [] : inside
    if !round.isEmpty { look.points = .init(by: "pen", pieces: round) }
  } else if let mouse = asked.mouse, mouse.count == 2, let under = smallest(in: found, where: { $0.insetBy(dx: -3, dy: -3).contains(CGPoint(x: mouse[0], y: mouse[1])) }) {
    look.points = .init(by: "mouse", pieces: [under])
  }
  return look
}

/// Half of it, or its middle, is in the ring.
private func covers(_ ring: CGRect, _ frame: CGRect) -> Bool {
  let shared = ring.intersection(frame)
  return !shared.isNull && shared.width * shared.height > frame.width * frame.height / 2
}
private func smallest(in found: [Seen], where fits: (CGRect) -> Bool) -> Int? {
  found.indices.filter { at in found[at].frame.map(fits) ?? false }.min { one, other in let a = found[one].frame!, b = found[other].frame!; return a.width * a.height < b.width * b.height }
}

/* ---- to draw on it ---- */

struct Spot: Decodable { let piece: Int; let words: String?; /** From another look by now, so the number means something else. */ var list: Int? }

/// What a drawing belongs to. When one of these moves, it doesn't fit any more.
private nonisolated(unsafe) var drawnOn: [(element: AXUIElement, frame: CGRect)] = []
private nonisolated(unsafe) var drawnIn: (app: pid_t, window: AXUIElement, frame: CGRect, title: String)?

/// Where they are at this moment, on the screen. Nil for what has gone meanwhile.
func places(of spots: [Spot]) -> [[Double]?] {
  line.sync {
    drawnOn = []
    drawnIn = held.flatMap { held in held.window.flatMap { window in frame(of: window).map { (held.app, window, $0, held.title) } } }
    return spots.map { spot in
      guard spot.list == nil || spot.list == seenList, seen.indices.contains(spot.piece), let found = place(of: seen[spot.piece], spot.words) else { return nil }
      if let first = seen[spot.piece].parts.first?.element, let its = frame(of: first) { drawnOn.append((first, its)) }
      return list(found)
    }
  }
}

private func place(of piece: Seen, _ words: String?) -> CGRect? {
  let frames = piece.parts.compactMap { frame(of: $0.element) }.filter { $0.width > 0 && $0.height > 0 }
  guard let whole = frames.dropFirst().reduce(frames.first, { $0?.union($1) }) else { return nil }
  guard let words, !words.isEmpty else { return whole }
  if let written = piece.now, let box = piece.parts.first?.element, written.contains(words) {
    let all = (textOf(box, kAXValueAttribute) ?? written) as NSString
    // A box with bold words in it is a page of its own, and only its parts know where they are.
    return bounds(of: all.range(of: words), in: box, of: all, frames[0]) ?? place(of: words, in: texts(under: read(box, kAXChildrenAttribute) as? [AXUIElement] ?? [], atMost: mostInBox).0) ?? whole
  }
  return piece.label == nil ? place(of: words, in: piece.parts) ?? whole : whole
}

/// They can go over more than one part of a sentence.
private func place(of words: String, in parts: [Seen.Part]) -> CGRect? {
  let wanted = (parts.map(\.words).joined() as NSString).range(of: words)
  guard wanted.location != NSNotFound else { return nil }
  var from = 0, found: CGRect?
  for part in parts {
    let its = part.words as NSString, shared = NSIntersectionRange(NSRange(location: from, length: its.length), wanted)
    if shared.length > 0, let frame = frame(of: part.element) {
      let raw = (textOf(part.element, kAXValueAttribute) ?? part.words) as NSString
      // A space we put between two parts isn't in the app.
      let at = NSRange(location: max(0, shared.location - from - max(0, its.length - raw.length)), length: shared.length)
      if let here = bounds(of: at, in: part.element, of: raw, frame) { found = found?.union(here) ?? here }
    }
    from += its.length
  }
  return found
}

private func bounds(of range: NSRange, in element: AXUIElement, of all: NSString, _ frame: CGRect) -> CGRect? {
  guard range.location != NSNotFound, range.length > 0, range.location + range.length <= all.length else { return nil }
  var asked = CFRange(location: range.location, length: range.length), answer: CFTypeRef?, found = CGRect.zero
  if let about = AXValueCreate(.cfRange, &asked), AXUIElementCopyParameterizedAttributeValue(element, kAXBoundsForRangeParameterizedAttribute as CFString, about, &answer) == .success, let answer, CFGetTypeID(answer) == AXValueGetTypeID(), AXValueGetValue(answer as! AXValue, .cgRect, &found),
    found.width > 1, found.height > 1, frame.insetBy(dx: -12, dy: -12).contains(CGPoint(x: found.midX, y: found.midY)) { return found }
  // It doesn't say. On one line it's about as far in as its letters are.
  guard frame.height < oneLine, !all.contains("\n") else { return nil }
  let letter = frame.width / CGFloat(all.length)
  return CGRect(x: frame.minX + letter * CGFloat(range.location), y: frame.minY, width: letter * CGFloat(range.length), height: frame.height)
}
private let oneLine: CGFloat = 34

/// Nothing moved, and they're still in that window. Asked a few times a second while something is drawn.
func isDrawingRight() -> Bool { onMain { inFront()?.processIdentifier }.map(isDrawingRight(in:)) ?? false }
func isDrawingRight(in front: pid_t) -> Bool {
  line.sync {
    guard let was = drawnIn, front == was.app, frame(of: was.window) == was.frame else { return false }
    let now = part(kAXFocusedWindowAttribute, of: AXUIElementCreateApplication(was.app))
    guard now.map({ CFEqual($0, was.window) }) ?? true, (textOf(was.window, kAXTitleAttribute) ?? "") == was.title else { return false }
    return drawnOn.allSatisfy { frame(of: $0.element) == $0.frame }
  }
}

/// Only on `line`.
func forgetSeen() { seen = []; drawnOn = []; drawnIn = nil }
