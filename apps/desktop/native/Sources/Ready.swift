// One press away, until they've said yes: the button is held with everything that stood there then. Right before the press it's all looked at once more, and anything else than what they said yes to stops it.
import AppKit
@preconcurrency import ApplicationServices
import Carbon.HIToolbox

/// What came of a press shows within this.
private let looksFor: TimeInterval = 4, selects: TimeInterval = 1
/// Less than this, and it stands where it stood.
let hardlyMoved: CGFloat = 4
/// A name on top of a chat stands in a low strip. What's taller has the messages in it.
let lowStrip: CGFloat = 160
/// What fills this much of a window is a page they're writing, and not a message.
private let wholePage: CGFloat = 0.4, mostBoxes = 6
/// So many steps out from a box, for what belongs to it.
private let mostAround = 8
/// So far apart, two things on one line still belong together.
private let nextTo: CGFloat = 24
/// From asking for a press to the press. Longer, and this Mac slept in between.
private let staysTrue: TimeInterval = 20

struct ToHold: Decodable { let id: String; let list: Int; let piece: Int; let words: String?; let name: String?; let to: Int?; let isKey: Bool; let never: Never }
/// Something as it stood there: what it's called, and where in the window. An app often draws the same thing anew, and then only that tells it's the same.
struct Marked { let element: AXUIElement, name: String, words: String, at: CGRect? }
struct Ready {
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
nonisolated(unsafe) var ready: [(id: String, it: Ready)] = []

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
private func besideBoxes(_ all: [Seen], but ours: [AXUIElement]) -> [String] { otherBoxes(all, but: ours).flatMap { beside($0.box, among: all) } }
private func otherBoxes(_ all: [Seen], but ours: [AXUIElement]) -> [(name: String, box: AXUIElement)] {
  all.compactMap { one in
    guard one.kind == "box", let box = one.parts.first?.element, textOf(box, kAXSubroleAttribute) != kAXSearchFieldSubrole, !ours.contains(where: { isSame(box, $0) }) else { return nil }
    return (one.words.trimmed, box)
  }
}
func beside(_ box: AXUIElement, among all: [Seen]) -> [String] {
  let words = all.filter { $0.kind != "box" && !$0.words.trimmed.isEmpty && $0.frame != nil }
  var now = part(kAXParentAttribute, of: box)
  for _ in 0..<mostAround {
    guard let here = now, let its = frame(of: here), its.height <= lowStrip else { break }
    let there = words.filter { $0.frame.map { its.contains(CGPoint(x: $0.midX, y: $0.midY)) } ?? false }
    if !there.isEmpty { return there.map(\.words.trimmed) }
    now = part(kAXParentAttribute, of: here)
  }
  // A page often doesn't tell the Mac about such a strip. Then it's what stands right next to the box on its line, and right next to that.
  guard var line = frame(of: box), line.height <= lowStrip else { return [] }
  var there: [String] = [], left = words.filter { $0.frame.map { $0.midY >= line.minY && $0.midY <= line.maxY } ?? false }
  while let next = left.firstIndex(where: { $0.frame.map { $0.minX - line.maxX <= nextTo && line.minX - $0.maxX <= nextTo } ?? false }) {
    let one = left.remove(at: next)
    there.append(one.words.trimmed)
    if let its = one.frame { line = CGRect(x: min(line.minX, its.minX), y: line.minY, width: max(line.maxX, its.maxX) - min(line.minX, its.minX), height: line.height) }
  }
  return there
}
func more(_ all: [String], than before: [String]) -> [String] {
  var left = before
  return all.filter { now in
    guard let at = left.firstIndex(where: { isSameText($0, now) }) else { return true }
    left.remove(at: at)
    return false
  }
}
private func hasMore(_ all: [String], than before: [String]) -> Bool { !more(all, than: before).isEmpty }

/* whose chat it is */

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
      guard let box = one.parts.first?.element, !filled.contains(where: { isSame($0.box, box) }), let words = inside(box).text?.trimmed, !onlyLetters(words).isEmpty else { return nil }
      return (box, one.words.trimmed, words, one.frame.map { area($0) < area(its) * wholePage } ?? false)
    }
    let stood = written.filter(\.isSmall).prefix(mostBoxes), theirs = stood.filter { !isOurs($0.box, $0.words) }, cursor = part(kAXFocusedUIElementAttribute, of: AXUIElementCreateApplication(place.app))
    let goes = !filled.isEmpty ? nil : asked.isKey ? stood.first { isSame($0.box, one) } : theirs.first { isSame($0.box, cursor) } ?? (theirs.count == 1 ? theirs.first : nil)
    // A name can become another one, "Sam Cole". The message itself never does: gone from its box, with "typing…" beside it, it was sent or taken out.
    let message = filled.map(\.words.count).max()
    let boxes = (goes.map { [(box: $0.box, words: $0.words, beside: nil)] } ?? filled).map { one -> (box: AXUIElement, words: String, now: String, became: [String]) in
      let now = inside(one.box).text?.trimmed ?? "", its = now.isEmpty ? one.beside.map { more(beside(one.box, among: all), than: $0) } ?? [] : []
      let became = one.words.count < message ?? 0 || its.contains { onlyLetters($0).contains(onlyLetters(one.words)) } ? its : []
      return (one.box, one.words, onlyLetters(now) == onlyLetters(one.words) || !became.isEmpty ? now : one.words, became)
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
  let isThere = { (frame: CGRect) -> Bool in abs(frame.minX - spot.x) < hardlyMoved && abs(frame.minY - spot.y) < hardlyMoved }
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

/// What came into another box since then, or beside it: "Maya" at "Cc". What that means is decided in core/deeds/joined.ts.
struct Came: Encodable { let box: String, words: [String] }
struct HowItIs: Encodable { let how: Stands; var came: [Came] = []; var isInFront = false; enum CodingKeys: String, CodingKey { case how = "is", came, isInFront } }
/// Only on `line`.
private func came(_ it: Ready, by never: Never) -> [Came] {
  let all = KakiteMac.words(in: it.window, by: never) ?? []
  return otherBoxes(all, but: it.boxes.map(\.box)).compactMap { one in
    let words = more(beside(one.box, among: all), than: it.rows) + more([inside(one.box).text?.trimmed ?? ""].filter { !$0.isEmpty }, than: it.filledIn)
    return words.isEmpty ? nil : Came(box: one.name, words: words)
  }
}

/// Outside the boxes. A longer text is cut into lines and paragraphs there, so they're read as one.
private func times(_ words: String, among all: [Seen]) -> Int { onlyLetters(all.filter { $0.now == nil }.map(\.words).joined()).components(separatedBy: onlyLetters(words)).count - 1 }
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
    let isEmpty = onlyLetters(inside(box).text ?? "").isEmpty
    return isEmpty && times(words, among: all) > before ? .there : .changed
  }
  if it.beside.contains(where: { !isSameText(inside($0.box).text ?? "", $0.words) }) || hasMore(filledIn(all), than: it.filledIn) || hasMore(besideBoxes(all, but: it.boxes.filter(\.became.isEmpty).map(\.box)), than: it.rows) || it.boxes.contains(where: { hasMore($0.became, than: beside($0.box, among: all)) }) { return .changed }
  // Looked at last: what they pressed themselves changes the page too.
  if it.to == nil, it.titled == nil, !it.around.isSubset(of: around(all, nil)) { return .another }
  guard let button = it.button else { return .ready }
  guard let its = again(button, in: it.window, by: never) else { return .another }
  return isOn(its) ? .ready : .off
}

/// The message itself, in its box. Only on `line`.
func aboutToGo(_ id: String) -> (Place, Selected)? {
  guard let it = ready.first(where: { $0.id == id })?.it, let one = it.boxes.max(by: { $0.now.count < $1.now.count }), let words = inside(one.box).text, isSameText(words, one.now) else { return nil }
  let all = CFRange(location: 0, length: words.utf16.count)
  return (Place(app: it.app, window: it.window, title: it.title, focused: one.box, label: "", cursor: .nowhere), Selected(element: one.box, words: words, range: all, canChange: false, frame: nil, link: nil))
}

struct Which: Decodable { let id: String; let never: Never; let old: String?; let words: String? }
func howIsIt(_ asked: Which) -> HowItIs {
  line.sync {
    guard let it = ready.first(where: { $0.id == asked.id })?.it else { return HowItIs(how: .gone) }
    let how = stands(it, by: asked.never)
    return HowItIs(how: how, came: how == .changed ? came(it, by: asked.never) : [], isInFront: isInFront(it.app))
  }
}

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
      let isOut = it.boxes.allSatisfy { onlyLetters(inside($0.box).text ?? "") != onlyLetters($0.words) }
      guard isOut, let all = KakiteMac.words(in: it.window, by: asked.never) else { return nil }
      return it.boxes.contains { times($0.words, among: all) > $0.times } ? Pressed(how: .there) : nil
    }
    if let isOver { return isOver }
  }
  return Pressed(how: .unsure)
}
private func says(_ all: [Seen]) -> [String] { all.map { "\($0.kind ?? "") \($0.words) \($0.now ?? "")" } }
