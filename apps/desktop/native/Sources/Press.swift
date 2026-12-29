// Uses an app by its own boxes and buttons: presses one, puts the cursor in one, brings one into sight. The mouse never moves. Which one, and whether it may, is decided elsewhere.
// Apple says that a press that "failed" can have worked. So what it answers counts for nothing here, only what's in the window afterwards.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

/// The words in a row don't take a press themselves, and the row does. This far up, and never something that fills much of the window: that would be the page.
private let mostUp = 4, mostOfWindow: CGFloat = 0.25
/// Browsers, and apps made like one, can be read long before they can be pressed: that only comes once they think a screen reader is there, and they take two seconds over it. Until then a press "works" and nothing happens.
private let presses: TimeInterval = 4, mostAsked = 60
private let settles: TimeInterval = 0.15, looksEvery: TimeInterval = 0.25, looksFor: TimeInterval = 4
private let comesToFront: TimeInterval = 3
private let selects: TimeInterval = 1, empties: TimeInterval = 1, selectsEvery: TimeInterval = 0.05
private let mostHeld = 5
private let moves: CGFloat = 4
/// They often ask for the next thing soon, and waking takes two seconds.
private let staysAwake: TimeInterval = 5 * 60
/// A name on top of a chat stands in a low strip. What's taller has the messages in it.
private let strip: CGFloat = 160
/// What fills this much of a window is a page they're writing, and not a message.
private let wholePage: CGFloat = 0.4, mostBoxes = 6
/// So many steps out from a box, for what belongs to it.
private let mostAround = 8
/// So far apart, two things on one line still belong together.
private let nextTo: CGFloat = 24
/// From asking for a press to the press. Longer, and this Mac slept in between.
private let staysTrue: TimeInterval = 20

/// `list`: which look the number is from. `name`: what's pressed has to be called exactly this.
struct Spots: Decodable { let list: Int; let piece: Int; let words: String?; var isFind: Bool?; var name: String? }

enum Acted: String, Encodable {
  case did
  /// It isn't there any more, or it's switched off.
  case gone, off
  /// They're in another window by now.
  case another
  case password
  /// Something is written in that box already.
  case full
  /// The words didn't go in.
  case notIn
}

private func actions(of element: AXUIElement) -> [String] {
  var all: CFArray?
  return AXUIElementCopyActionNames(element, &all) == .success ? all as? [String] ?? [] : []
}
private func isOn(_ element: AXUIElement) -> Bool { read(element, kAXEnabledAttribute) as? Bool ?? true }
private func area(_ frame: CGRect?) -> CGFloat { frame.map { max(1, $0.width * $0.height) } ?? 1 }

/// What really takes the press.
private func pressable(from element: AXUIElement, in window: AXUIElement) -> AXUIElement? {
  let most = max(area(frame(of: element)), area(frame(of: window)) * mostOfWindow)
  var now: AXUIElement? = element
  for step in 0...mostUp {
    guard let here = now, let role = textOf(here, kAXRoleAttribute), ![kAXWindowRole, "AXWebArea", kAXScrollAreaRole, kAXApplicationRole].contains(role) else { return nil }
    if step > 0, area(frame(of: here)) > most { return nil }
    if actions(of: here).contains(kAXPressAction) { return here }
    now = part(kAXParentAttribute, of: here)
  }
  return nil
}

private func nameOf(_ element: AXUIElement) -> String { [kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute].compactMap { textOf(element, $0) }.first { !$0.isEmpty } ?? "" }
/// Its whole name: what it calls itself, and every word that stands in it. A link that says "Delete this chat" can be found by "this chat", and is still that link.
private func whole(_ element: AXUIElement) -> String {
  let own = nameOf(element).trimmed, inside = texts(under: read(element, kAXChildrenAttribute) as? [AXUIElement] ?? [], atMost: mostAsked).0.map(\.words).joined().trimmed
  return inside.isEmpty || own.contains(inside) ? own : own.isEmpty || inside.contains(own) ? inside : "\(own) \(inside)"
}
/// What does something by itself. Everything else is a row, or something with more in it.
private let acts: [String: String] = [kAXButtonRole: "button", kAXMenuButtonRole: "button", kAXPopUpButtonRole: "button", kAXDisclosureTriangleRole: "button", "AXLink": "link", kAXMenuItemRole: "menu item"]
/// `isRow`: it stands in a list, so pressing it opens something.
struct Whole: Encodable { let name: String; let kind: String?; let isRow: Bool; enum CodingKeys: String, CodingKey { case name, kind = "is", isRow } }
func wholeOf(_ spot: Spots) -> Whole? {
  line.sync {
    guard let window = seenIn?.window, let target = element(spot).flatMap({ pressable(from: $0, in: window) }) else { return nil }
    return Whole(name: whole(target), kind: textOf(target, kAXRoleAttribute).flatMap { acts[$0] }, isRow: isInList(up(from: target)))
  }
}

/// Which apps were told that somebody reads them, and have to hear that it's over. Only touched on `line`.
private nonisolated(unsafe) var woken: Set<pid_t> = []
private func isRead(_ app: pid_t, _ isSo: Bool) { AXUIElementSetAttributeValue(AXUIElementCreateApplication(app), "AXEnhancedUserInterface" as CFString, isSo ? kCFBooleanTrue : kCFBooleanFalse) }
/// Something in there takes a press. Without any button it can't be told, and then it isn't waited for either.
private func takesPresses(_ window: AXUIElement, by never: Never) -> Bool {
  guard let all = words(in: window, by: never) else { return true }
  let buttons = all.filter { $0.kind == "button" }
  return (buttons.isEmpty ? all : buttons).prefix(mostAsked).contains { one in one.parts.first.map { pressable(from: $0.element, in: window) != nil } ?? false }
}
/// `can`: there's something in front that can be used. `isBrowser`: whose pages it shows, nobody knows.
struct Begun: Encodable { let can: Bool; let isBrowser: Bool }
func beginUsing(_ never: Never) -> Begun { Begun(can: wakes(never), isBrowser: line.sync { held?.app }.map(isBrowser) ?? false) }
private func wakes(_ never: Never) -> Bool {
  line.sync {
    filled = []
    nevers = never
    guard let held, let window = held.window else { return false }
    guard leftOut(held, by: never) == nil, !takesPresses(window, by: never) else { return true }
    if read(AXUIElementCreateApplication(held.app), "AXEnhancedUserInterface") as? Bool != true { isRead(held.app, true); woken.insert(held.app) }
    let until = Date(timeIntervalSinceNow: presses)
    while Date() < until, !takesPresses(window, by: never) { Thread.sleep(forTimeInterval: looksEvery) }
    return true
  }
}
/// Not while something waits there for their yes: its button would be gone.
private func letGo() { for app in woken where !ready.contains(where: { $0.it.app == app }) { isRead(app, false); woken.remove(app) } }
func endUsing() { DispatchQueue.global().asyncAfter(deadline: .now() + staysAwake) { line.sync { letGo() } } }

/// Only on `line`. The very part they meant, when it's a link in the middle of a sentence.
private func element(_ spot: Spots) -> AXUIElement? {
  guard spot.list == seenList, seen.indices.contains(spot.piece) else { return nil }
  let parts = seen[spot.piece].parts
  guard let words = spot.words, !words.isEmpty else { return parts.first?.element }
  return parts.first { $0.words.contains(words) }?.element
}

/// The window that was looked at is still the one in front of them. Only on `line`.
private func isStillThere(_ was: Place) -> Bool {
  guard let window = was.window else { return false }
  return isSame(part(kAXFocusedWindowAttribute, of: AXUIElementCreateApplication(was.app)) ?? window, window)
}
private func isInFront(_ app: pid_t) -> Bool { onMain { inFront()?.processIdentifier } == app }

private func press(_ target: AXUIElement) { _ = AXUIElementPerformAction(target, kAXPressAction as CFString) }

func pressPiece(_ spot: Spots) -> Acted {
  line.sync {
    guard spot.list == seenList else { return .gone }
    guard let place = seenIn, let window = place.window, isInFront(place.app), isStillThere(place) else { return .another }
    guard let its = element(spot) else { return .gone }
    // An item in the menu at the top has no size until it's opened, and takes the press itself.
    guard let target = pressable(from: its, in: window) else { return isOn(its) ? .gone : .off }
    guard isOn(target) else { return .off }
    // It can have become something else since it was judged.
    guard whole(target) == spot.name else { return .gone }
    press(target)
    return .did
  }
}

func showPiece(_ spot: Spots) -> Acted {
  line.sync {
    guard let its = element(spot) else { return .gone }
    return AXUIElementPerformAction(its, "AXScrollToVisible" as CFString) == .success ? .did : .gone
  }
}

/* ---- words into a box ---- */

/// Where they went in since this began, to look at once more before anything is pressed. Only touched on `line`.
/// What's never looked at, as they had set it when this began.
private nonisolated(unsafe) var nevers: Never?
/// `beside`: what stood next to that box before.
private nonisolated(unsafe) var filled: [(box: AXUIElement, words: String, beside: [String]?)] = []
/// Names we looked for, and where. Only those may be taken out again: anything else in a box is theirs.
private nonisolated(unsafe) var looked: [(box: AXUIElement, words: String)] = []
private func isOurs(_ box: AXUIElement, _ words: String) -> Bool { looked.contains { isSame($0.box, box) && bare($0.words) == bare(words) } }

private func focus(_ box: AXUIElement, in app: pid_t) -> Bool {
  let owner = AXUIElementCreateApplication(app)
  if isSame(part(kAXFocusedUIElementAttribute, of: owner), box) { return true }
  AXUIElementSetAttributeValue(box, kAXFocusedAttribute as CFString, kCFBooleanTrue)
  Thread.sleep(forTimeInterval: settles)
  if isSame(part(kAXFocusedUIElementAttribute, of: owner), box) { return true }
  // Some boxes only wake up when they're pressed.
  if actions(of: box).contains(kAXPressAction) { press(box); Thread.sleep(forTimeInterval: settles) }
  return isSame(part(kAXFocusedUIElementAttribute, of: owner), box)
}
/// The same text to the letter. Only spaces, lines and the shape of quotes may differ, because apps change those: "$14.50" isn't "$1450". The card compares the same way, in core/pressing.ts.
private func asWritten(_ words: String) -> String {
  String(String.UnicodeScalarView(words.precomposedStringWithCanonicalMapping.unicodeScalars.compactMap { one -> Unicode.Scalar? in
    if one.properties.isWhitespace || (0x200B...0x200F).contains(one.value) || [0x2060, 0xFEFF, 0xFFFC].contains(one.value) { return nil }
    if "\u{2018}\u{2019}\u{201A}\u{201B}\u{02BC}\u{2032}".unicodeScalars.contains(one) { return "'" }
    return "\u{201C}\u{201D}\u{201E}\u{201F}\u{2033}\u{00AB}\u{00BB}".unicodeScalars.contains(one) ? "\"" : one
  }))
}
private func isSameText(_ one: String, _ other: String) -> Bool { asWritten(one) == asWritten(other) }
private func bare(_ words: String) -> String { let only = String(String.UnicodeScalarView(words.unicodeScalars.filter(CharacterSet.alphanumerics.contains))); return only.isEmpty ? words.filter { !$0.isWhitespace } : only }

func fill(_ spot: Spots) -> Acted {
  guard let words = spot.words else { return .notIn }
  let (why, box, stood) = line.sync { () -> (Acted?, AXUIElement?, [String]) in
    guard spot.list == seenList else { return (.gone, nil, []) }
    guard let was = seenIn, isInFront(was.app), isStillThere(was) else { return (.another, nil, []) }
    guard seen.indices.contains(spot.piece), let box = seen[spot.piece].parts.first?.element, let its = textOf(box, kAXRoleAttribute) else { return (.gone, nil, []) }
    guard textOf(box, kAXSubroleAttribute) != kAXSecureTextFieldSubrole, its != "AXButton", !isTypingHidden() else { return (.password, nil, []) }
    // An older search is in the way. Anything else that's written there is theirs, and stays.
    if let old = inside(box).text, !bare(old).isEmpty {
      guard spot.isFind == true, seen[spot.piece].kind == "search box" || isOurs(box, old) else { return (.full, nil, []) }
      AXUIElementSetAttributeValue(box, kAXValueAttribute as CFString, "" as CFString)
      // A browser does that a moment later.
      let until = Date(timeIntervalSinceNow: empties)
      while !bare(inside(box).text ?? "").isEmpty, Date() < until { Thread.sleep(forTimeInterval: selectsEvery) }
      guard bare(inside(box).text ?? "").isEmpty else { return (.full, nil, []) }
    }
    guard focus(box, in: was.app) else { return (.gone, nil, []) }
    held = place(in: was.app)
    return (nil, box, beside(box, among: seen))
  }
  if let why { return why }
  switch put(Words(words: words, here: true, over: nil, old: nil), only: box) {
  case .isIn:
    // Only what we can read there ourselves can be pressed afterwards.
    if let box { line.sync { if spot.isFind == true { looked = looked.suffix(mostHeld) + [(box, words)] } else { filled.append((box, words, stood)) } } }
    return .did
  case .password: return .password
  default:
    // Some apps make a name of an address the moment it comes in. Then the box is empty, and it stands beside it.
    let isBeside = line.sync { () -> Bool in
      guard spot.isFind != true, let box, let nevers, let window = seenIn?.window, bare(inside(box).text ?? "").isEmpty, let all = KakiteMac.words(in: window, by: nevers) else { return false }
      guard more(beside(box, among: all), than: stood).contains(where: { bare($0).contains(bare(words)) }) else { return false }
      filled.append((box, words, stood))
      return true
    }
    return isBeside ? .did : .notIn
  }
}

/// Return goes to whatever has the cursor. So it has to be this very box, looked at right before. Only on `line`.
private func pressReturn(in box: AXUIElement, of app: pid_t) -> Bool {
  guard isInFront(app), isSame(part(kAXFocusedUIElementAttribute, of: AXUIElementCreateApplication(app)), box), !isTypingHidden() else { return false }
  return KakiteMac.press(CGKeyCode(kVK_Return), with: [])
}
func enter(_ spot: Spots) -> Acted {
  line.sync {
    guard spot.list == seenList else { return .gone }
    guard let place = seenIn, isStillThere(place) else { return .another }
    guard let box = element(spot) else { return .gone }
    return pressReturn(in: box, of: place.app) ? .did : .another
  }
}

/* ---- one press away, until they've said yes ---- */

struct ToHold: Decodable { let id: String; let list: Int; let piece: Int; let words: String?; let name: String?; let to: Int?; let isKey: Bool; let never: Never }
/// Something as it stood there: what it's called, and where in the window. An app often draws the same thing anew, and then only that tells it's the same.
private struct Marked { let element: AXUIElement, name: String, words: String, at: CGRect? }
private struct Ready {
  let app: pid_t, window: AXUIElement, title: String
  /// Nil: the Return key, in the last box.
  let button: Marked?
  /// `times`: how often the same words stood in the window already. "Ok" often does.
  /// `now` is how it stood in there when the card was made. The app may have changed a mark or two in our words, and nothing may change after that.
  /// `became`: the app made something of them that stands beside the box, and the box is empty again. "sam@example.com" in "To" becomes a button called "Sam". That has to stay there.
  let boxes: [(box: AXUIElement, words: String, now: String, times: Int, became: [String])]
  /// What else stands in a box there, and is on the card. It has to be the same, and says nothing about whether it went.
  let beside: [(box: AXUIElement, words: String)]
  /// What stood in every box, and how each choice stood. An empty box was on no card, so whatever comes into one since then, nobody has said yes to.
  let filledIn: [String]
  /// What stood beside the other boxes.
  let rows: [String]
  /// Whose chat it is, as it stands on top of it. A list beside it says "Dad" too, and still says it when another chat is open.
  let to: Marked?
  /// Or as the window itself is called.
  let titled: String?, site: String?
  /// Without such a name: everything that stood there. If any of it is gone by then, it may be another page.
  let around: Set<String>
}
/// Only touched on `line`. Gone when Kakite is closed, and then nothing can be pressed any more.
private nonisolated(unsafe) var ready: [(id: String, it: Ready)] = []

private func isIn(_ column: CGRect?, _ one: CGRect?) -> Bool { guard let column else { return true }; return one.map { $0.minX < column.maxX && $0.maxX > column.minX } ?? false }
private func around(_ all: [Seen], _ column: CGRect?) -> Set<String> { Set(all.filter { $0.now == nil && $0.kind != "menu item" && isIn(column, $0.frame) }.map { $0.words.trimmed }.filter { !$0.isEmpty }) }

/// What somebody picks or turns on, by the names `Looker` has for them.
private let choices: Set<String> = ["checkbox", "option", "choice", "number"]
/// Not where they look for something: that goes nowhere. By what's in them, because an app can draw a box again while nobody touches it.
private func filledIn(_ all: [Seen]) -> [String] {
  all.compactMap { one in
    if one.kind == "box" { return one.parts.first.flatMap { inside($0.element).text?.trimmed }.flatMap { $0.isEmpty ? nil : $0 } }
    return one.kind.map(choices.contains) == true ? one.now.map { "\(one.words.trimmed): \($0)" } : nil
  }
}
/// A name put into "Cc" becomes a button beside that box, and the box is empty again. So this is what stands with each of the other boxes, in the smallest low strip that has something in it. Not with ours: there it's only smileys. And not where they search: nobody gets anything from there, and "4 unread" often stands beside it.
private func besideBoxes(_ all: [Seen], but ours: [AXUIElement]) -> [String] {
  all.filter { one in one.kind == "box" && one.parts.first.map { textOf($0.element, kAXSubroleAttribute) != kAXSearchFieldSubrole } == true && !ours.contains { its in one.parts.first.map { isSame($0.element, its) } ?? false } }.flatMap { one in one.parts.first.map { beside($0.element, among: all) } ?? [] }
}
private func beside(_ box: AXUIElement, among all: [Seen]) -> [String] {
  let words = all.filter { $0.kind != "box" && !$0.words.trimmed.isEmpty && $0.frame != nil }
  var now = part(kAXParentAttribute, of: box)
  for _ in 0..<mostAround {
    guard let here = now, let its = frame(of: here), its.height <= strip else { break }
    let there = words.filter { $0.frame.map { its.contains(CGPoint(x: $0.midX, y: $0.midY)) } ?? false }
    if !there.isEmpty { return there.map(\.words.trimmed) }
    now = part(kAXParentAttribute, of: here)
  }
  // A page often doesn't tell the Mac about such a strip. Then it's what stands right next to the box on its line, and right next to that.
  guard var line = frame(of: box), line.height <= strip else { return [] }
  var there: [String] = [], left = words.filter { $0.frame.map { $0.midY >= line.minY && $0.midY <= line.maxY } ?? false }
  while let next = left.firstIndex(where: { $0.frame.map { $0.minX - line.maxX <= nextTo && line.minX - $0.maxX <= nextTo } ?? false }) {
    let one = left.remove(at: next)
    there.append(one.words.trimmed)
    if let its = one.frame { line = CGRect(x: min(line.minX, its.minX), y: line.minY, width: max(line.maxX, its.maxX) - min(line.minX, its.minX), height: line.height) }
  }
  return there
}
private func more(_ all: [String], than before: [String]) -> [String] {
  var left = before
  return all.filter { now in
    guard let at = left.firstIndex(where: { isSameText($0, now) }) else { return true }
    left.remove(at: at)
    return false
  }
}
private func hasMore(_ all: [String], than before: [String]) -> Bool { !more(all, than: before).isEmpty }

/* whose chat it is */

private let listed: Set<String> = [kAXListRole, kAXTableRole, kAXOutlineRole, kAXRowRole, kAXScrollAreaRole, "AXContentList", "AXApplicationLog", "AXDefinitionList"]
/// From it up to its window.
private func up(from element: AXUIElement) -> [AXUIElement] {
  var all: [AXUIElement] = [], now: AXUIElement? = element
  while let here = now, all.count < 140, textOf(here, kAXRoleAttribute) != kAXWindowRole { all.append(here); now = part(kAXParentAttribute, of: here) }
  return all
}
/// A list of its own in there. The page, and everything around it, scrolls too, and that makes it no list.
private let rows = listed.subtracting([kAXScrollAreaRole])
private func isInList(_ way: [AXUIElement]) -> Bool { way.prefix { textOf($0, kAXRoleAttribute) != "AXWebArea" }.contains { one in [kAXRoleAttribute, kAXSubroleAttribute].contains { textOf(one, $0).map(rows.contains) ?? false } } }
private func isListed(_ one: AXUIElement) -> Bool { [kAXRoleAttribute, kAXSubroleAttribute].contains { textOf(one, $0).map(listed.contains) ?? false } }
/// The name stands on top of the chat this belongs to. In a group, "Dad" stands over every message of Dad's too, and that says nothing about who reads it.
/// So it has to be in a low strip of its own, in no list, with nothing over it. Where that can't be seen, nobody is named.
/// `row`: it only stands beside the button, in the same row of a list. That says which row, and not who it goes to: "Sam", and "Join" beside him, in the family's chat.
private enum Stood { case onTop, row }
private func standing(_ name: Seen, of its: AXUIElement, isBox: Bool, among all: [Seen]) -> Stood? {
  guard let element = name.parts.first?.element, let at = name.frame, let there = frame(of: its) else { return nil }
  let below = up(from: its), mine = up(from: element)
  guard let meets = mine.firstIndex(where: { one in below.contains { isSame($0, one) } }), let both = frame(of: mine[meets]) else { return nil }
  guard !mine[..<meets].contains(where: isListed) else { return nil }
  if isBox {
    guard at.maxY <= there.minY + moves, meets > 0, let own = frame(of: mine[meets - 1]), own.height <= strip else { return nil }
  } else {
    // The button is beside the name: "Dad", and "Voice call" in the same strip.
    guard both.height <= strip else { return nil }
    if isInList(Array(mine[meets...])) { return .row }
  }
  // What a browser has over its page isn't a part of it.
  let top = below.last { textOf($0, kAXRoleAttribute) == "AXWebArea" }.flatMap(frame(of:))?.minY ?? -.infinity
  let isUnder = all.contains { one in
    guard let other = one.frame, other.minY >= top - moves else { return false }
    return other.maxY <= at.minY + moves && other.minX < both.maxX && other.maxX > both.minX
  }
  return isUnder ? nil : .onTop
}
/// "(2) Dad | WhatsApp" is called Dad, in WhatsApp or on its page. "Dad - 60th birthday" is somebody else's chat.
private func isCalled(_ title: String, _ name: String, in app: pid_t, on site: String?) -> Bool {
  let parts = { (words: String) in words.components(separatedBy: CharacterSet(charactersIn: "|–—•·")).flatMap { $0.components(separatedBy: " - ") }.map { bare($0).lowercased() }.filter { !$0.isEmpty } }
  let own = [NSRunningApplication(processIdentifier: app)?.localizedName.map { bare($0).lowercased() }].compactMap(\.self) + (site?.lowercased().components(separatedBy: ".") ?? []), wanted = parts(name)
  return !wanted.isEmpty && parts(title.replacingOccurrences(of: "^\\s*\\(\\d+\\+?\\)\\s*", with: "", options: .regularExpression)).filter { wanted.contains($0) || !own.contains($0) } == wanted
}

struct Holding: Encodable {
  struct Stood: Encodable { let name: String, words: String, goes: Bool }
  let isHeld: Bool
  /// Whose chat it is, if the window says so.
  var to: String?
  /// Or which row of a list the button is in.
  var row: String?
  /// What stood in the boxes already, so it's on the card. `goes`: the press may send that.
  var stood: [Stood] = []
  /// Something else is written there: a whole page, or what's out of sight. It has to stay the same too.
  var hasMore = false
}
func holdReady(_ asked: ToHold) -> Holding {
  line.sync {
    guard asked.list == seenList, let place = seenIn, let window = place.window, let its = frame(of: window), let one = element(Spots(list: asked.list, piece: asked.piece, words: asked.words)) else { return Holding(isHeld: false) }
    let button = asked.isKey ? nil : pressable(from: one, in: window)
    // It's still what the card is going to say.
    if let button, whole(button) != asked.name || whole(button).isEmpty { return Holding(isHeld: false) }
    let there = { (frame: CGRect?) in frame.map { $0.offsetBy(dx: -its.minX, dy: -its.minY) } }
    let all = KakiteMac.words(in: window, by: asked.never) ?? []
    // They can have written it themselves, and only want it sent.
    let written = seen.filter { $0.kind == "box" }.compactMap { one -> (box: AXUIElement, name: String, words: String, isSmall: Bool)? in
      guard let box = one.parts.first?.element, !filled.contains(where: { isSame($0.box, box) }), let words = inside(box).text?.trimmed, !bare(words).isEmpty else { return nil }
      return (box, one.words.trimmed, words, one.frame.map { area($0) < area(its) * wholePage } ?? false)
    }
    let stood = written.filter(\.isSmall).prefix(mostBoxes), theirs = stood.filter { !isOurs($0.box, $0.words) }, cursor = part(kAXFocusedUIElementAttribute, of: AXUIElementCreateApplication(place.app))
    let goes = !filled.isEmpty ? nil : asked.isKey ? stood.first { isSame($0.box, one) } : theirs.first { isSame($0.box, cursor) } ?? (theirs.count == 1 ? theirs.first : nil)
    // A name can become another one, "Sam Cole". The message itself never does: gone from its box, with "typing…" beside it, it was sent or taken out.
    let message = filled.map(\.words.count).max()
    let boxes = (goes.map { [(box: $0.box, words: $0.words, beside: nil)] } ?? filled).map { one -> (box: AXUIElement, words: String, now: String, became: [String]) in
      let now = inside(one.box).text?.trimmed ?? "", its = now.isEmpty ? one.beside.map { more(beside(one.box, among: all), than: $0) } ?? [] : []
      let became = one.words.count < message ?? 0 || its.contains { bare($0).contains(bare(one.words)) } ? its : []
      return (one.box, one.words, bare(now) == bare(one.words) || !became.isEmpty ? now : one.words, became)
    }
    // Then the card says what's really in there.
    let altered = boxes.map { one in (box: one.box, words: one.words, now: one.became.isEmpty ? one.now : one.became.filter { $0.contains { $0.isLetter || $0.isNumber } }.joined(separator: ", ")) }.filter { !isSameText($0.now, $0.words) }.map { one in Holding.Stood(name: seen.first { $0.parts.first.map { isSame($0.element, one.box) } ?? false }?.words.trimmed ?? "", words: one.now, goes: true) }
    if button == nil, !asked.isKey || !boxes.contains(where: { isSame($0.box, one) }) { return Holding(isHeld: false) }
    let named = asked.to.flatMap { seen.indices.contains($0) ? seen[$0].words.trimmed : nil } ?? "", low = boxes.last?.box
    let title = textOf(window, kAXTitleAttribute) ?? ""
    let stands = named.isEmpty ? [] : ([asked.to.map { seen[$0] }].compactMap(\.self) + seen).filter { $0.now == nil && $0.words.trimmed == named }.map { ($0, standing($0, of: low ?? one, isBox: low != nil, among: all)) }
    let over = stands.first { $0.1 == .onTop } ?? stands.first { $0.1 == .row }
    let to = over.flatMap { over in over.0.parts.first.map { Marked(element: $0.element, name: whole($0.element), words: named, at: there(over.0.frame)) } }.flatMap { $0.name.isEmpty ? nil : $0 }
    let site = site(around: one), titled = to == nil && !named.isEmpty && isCalled(title, named, in: place.app, on: site) ? named : nil
    let it = Ready(
      app: place.app, window: window, title: title,
      button: button.map { Marked(element: $0, name: whole($0), words: seen[asked.piece].words.trimmed, at: there(seen[asked.piece].frame)) },
      boxes: boxes.map { ($0.box, $0.words, $0.now, times($0.words, among: all), $0.became) }, beside: written.filter { one in !isOurs(one.box, one.words) && !boxes.contains { isSame($0.box, one.box) } }.map { ($0.box, $0.words) },
      filledIn: filledIn(all), rows: besideBoxes(all, but: boxes.filter(\.became.isEmpty).map(\.box)), to: to, titled: titled, site: site, around: to == nil && titled == nil ? around(all, low.flatMap(frame(of:))) : [])
    ready = ready.filter { $0.id != asked.id }.suffix(mostHeld - 1) + [(asked.id, it)]
    filled = []
    let isRow = to != nil && over?.1 == .row
    return Holding(isHeld: true, to: isRow ? nil : to?.words ?? titled, row: isRow ? to?.words : nil, stood: altered + stood.map { one in .init(name: one.name, words: one.words, goes: goes.map { isSame($0.box, one.box) } ?? false) }, hasMore: written.count > stood.count)
  }
}
/// The same thing, or what the app drew in its place: called the same, at the same spot.
private func again(_ one: Marked, in window: AXUIElement, by never: Never) -> AXUIElement? {
  if whole(one.element) == one.name, textOf(one.element, kAXRoleAttribute) != nil { return one.element }
  guard let at = one.at, let its = frame(of: window), let all = KakiteMac.words(in: window, by: never) else { return nil }
  let spot = CGPoint(x: its.minX + at.minX, y: its.minY + at.minY)
  let isThere = { (frame: CGRect) -> Bool in abs(frame.minX - spot.x) < moves && abs(frame.minY - spot.y) < moves }
  return all.first { $0.words.trimmed == one.words && $0.frame.map(isThere) == true }?.parts.first?.element
}

enum Stands: String, Encodable {
  case ready
  /// It isn't in the box any more, and stands in the window: they pressed it themselves.
  case there
  /// Kakite doesn't know it any more, or that app or window is gone.
  case gone
  /// Another chat or another page is open in it.
  case another
  /// Other words are in the box.
  case changed
  case off
  /// It's a bank, a password app, or one they've told Kakite to stay out of since.
  case never
}

/// Outside the boxes. A longer text is cut into lines and paragraphs there, so they're read as one.
private func times(_ words: String, among all: [Seen]) -> Int { bare(all.filter { $0.now == nil }.map(\.words).joined()).components(separatedBy: bare(words)).count - 1 }
/// Only on `line`.
private func stands(_ it: Ready, by never: Never) -> Stands {
  guard NSRunningApplication(processIdentifier: it.app)?.isTerminated == false, frame(of: it.window) != nil else { return .gone }
  let called = textOf(it.window, kAXTitleAttribute) ?? ""
  guard leftOut(app: it.app, by: never) == nil, leftOut(window: called, by: never) == nil, let all = KakiteMac.words(in: it.window, by: never) else { return .never }
  if let to = it.to, again(to, in: it.window, by: never) == nil { return .another }
  if let titled = it.titled, !isCalled(called, titled, in: it.app, on: it.site) { return .another }
  let now = Place(app: it.app, window: it.window, title: called, focused: nil, label: "", cursor: .nowhere)
  // Its title often counts what's new, or says that it's being written.
  if it.to == nil, it.titled == nil, !isStill(Place(app: it.app, window: it.window, title: it.title, focused: nil, label: "", cursor: .nowhere), now) { return .another }
  for (box, words, was, before, _) in it.boxes where !isSameText(inside(box).text ?? "", was) {
    let isEmpty = bare(inside(box).text ?? "").isEmpty
    return isEmpty && times(words, among: all) > before ? .there : .changed
  }
  if it.beside.contains(where: { !isSameText(inside($0.box).text ?? "", $0.words) }) || hasMore(filledIn(all), than: it.filledIn) || hasMore(besideBoxes(all, but: it.boxes.filter(\.became.isEmpty).map(\.box)), than: it.rows) || it.boxes.contains(where: { hasMore($0.became, than: beside($0.box, among: all)) }) { return .changed }
  // Looked at last: what they pressed themselves changes the page too.
  if it.to == nil, it.titled == nil, !it.around.isSubset(of: around(all, nil)) { return .another }
  guard let button = it.button else { return .ready }
  guard let its = again(button, in: it.window, by: never) else { return .another }
  return isOn(its) ? .ready : .off
}

struct Which: Decodable { let id: String; let never: Never; let old: String?; let words: String? }
func howIsIt(_ asked: Which) -> Stands { line.sync { ready.first { $0.id == asked.id }.map { stands($0.it, by: asked.never) } ?? .gone } }

struct Pressed: Encodable {
  enum Is: String, Encodable { case there, changed, unsure, no }
  let how: Is
  var why: Stands?
  enum CodingKeys: String, CodingKey { case how = "is", why }
}

/// They wrote it another way on the card. The old words are taken out first, and only if they're exactly those.
private func swap(_ it: Ready, _ old: String, to new: String) -> Ready? {
  guard let at = it.boxes.firstIndex(where: { $0.words == old }) else { return nil }
  let box = it.boxes[at].box
  let isReady = line.sync { () -> Bool in
    guard focus(box, in: it.app), let count = inside(box).count ?? inside(box).text?.utf16.count else { return false }
    var all = CFRange(location: 0, length: count)
    guard let range = AXValueCreate(.cfRange, &all) else { return false }
    AXUIElementSetAttributeValue(box, kAXSelectedTextRangeAttribute as CFString, range)
    // It takes a moment before the app says so itself.
    let until = Date(timeIntervalSinceNow: selects)
    while Date() < until { if selected(in: box, isBox: true)?.bare == old.trimmed { return true }; Thread.sleep(forTimeInterval: selectsEvery) }
    return false
  }
  guard isReady, put(Words(words: new, here: true, over: .these, old: old)) == .isIn else { return nil }
  var boxes = it.boxes, filledIn = it.filledIn
  if let was = filledIn.firstIndex(where: { isSameText($0, boxes[at].now) }) { filledIn[was] = new }
  boxes[at].words = new
  boxes[at].now = new
  return Ready(app: it.app, window: it.window, title: it.title, button: it.button, boxes: boxes, beside: it.beside, filledIn: filledIn, rows: it.rows, to: it.to, titled: it.titled, site: it.site, around: it.around)
}

/// Once, and never again for the same yes: whatever happens, it isn't held any more afterwards.
func pressReady(_ asked: Which) -> Pressed {
  let began = Date()
  guard var it = line.sync(execute: { ready.first { $0.id == asked.id }?.it }) else { return Pressed(how: .no, why: .gone) }
  if !isInFront(it.app) {
    comeForward(it.app)
    guard isInFront(it.app) else { return Pressed(how: .no, why: .gone) }
  }
  let before = line.sync { stands(it, by: asked.never) }
  // Looked at for as long as it takes, and only then let go of.
  defer { endUsing() }
  if before == .there { line.sync { ready.removeAll { $0.id == asked.id } }; return Pressed(how: .there) }
  guard before == .ready else { return Pressed(how: .no, why: before) }
  if let old = asked.old, let new = asked.words, old != new {
    guard let now = swap(it, old, to: new) else { return Pressed(how: .no, why: .changed) }
    it = now
  }
  let was = line.sync { () -> [Seen]? in
    // Looked at once more, right before.
    guard stands(it, by: asked.never) == .ready, isStillThere(Place(app: it.app, window: it.window, title: "", focused: nil, label: "", cursor: .nowhere)) else { return nil }
    let seen = KakiteMac.words(in: it.window, by: asked.never) ?? []
    guard Date().timeIntervalSince(began) < staysTrue else { return nil }
    if let button = it.button { guard let its = again(button, in: it.window, by: asked.never).flatMap({ pressable(from: $0, in: it.window) }) else { return nil }; press(its) } else if let box = it.boxes.last?.box, focus(box, in: it.app) { guard pressReturn(in: box, of: it.app) else { return nil } } else { return nil }
    return seen
  }
  guard let was else { return Pressed(how: .no, why: .changed) }
  line.sync { ready.removeAll { $0.id == asked.id } }
  let until = Date(timeIntervalSinceNow: looksFor)
  while Date() < until {
    Thread.sleep(forTimeInterval: looksEvery)
    let isOver = line.sync { () -> Pressed? in
      if it.boxes.isEmpty { return frame(of: it.window) == nil || says(KakiteMac.words(in: it.window, by: asked.never) ?? []) != says(was) ? Pressed(how: .changed) : nil }
      let isOut = it.boxes.allSatisfy { bare(inside($0.box).text ?? "") != bare($0.words) }
      guard isOut, let all = KakiteMac.words(in: it.window, by: asked.never) else { return nil }
      return it.boxes.contains { times($0.words, among: all) > $0.times } ? Pressed(how: .there) : nil
    }
    if let isOver { return isOver }
  }
  return Pressed(how: .unsure)
}
private func says(_ all: [Seen]) -> [String] { all.map { "\($0.kind ?? "") \($0.words) \($0.now ?? "")" } }

private func comeForward(_ app: pid_t) {
  guard let its = NSRunningApplication(processIdentifier: app), let place = its.bundleURL else { return }
  let how = NSWorkspace.OpenConfiguration()
  how.activates = true
  onMain { NSWorkspace.shared.openApplication(at: place, configuration: how) }
  let until = Date(timeIntervalSinceNow: comesToFront)
  while Date() < until, !isInFront(app) { Thread.sleep(forTimeInterval: settles) }
}

/* ---- they come first ---- */

/// While something is being done in their app. A press of ours moves no mouse, and the keys we press ourselves say who they're from.
@MainActor final class Hands {
  static let shared = Hands()
  private var watcher: Any?
  func watch(_ isOn: Bool) {
    if let watcher { NSEvent.removeMonitor(watcher) }
    watcher = !isOn ? nil : NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown, .keyDown, .scrollWheel]) { event in
      guard event.cgEvent?.getIntegerValueField(.eventSourceUnixProcessID) != Int64(getpid()) else { return }
      tell(.hands)
    }
  }
}
