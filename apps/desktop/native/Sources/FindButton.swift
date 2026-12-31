// Which part of an app takes a press, what it's called, and whose chat it stands in. Nothing is pressed here.
import AppKit
@preconcurrency import ApplicationServices

/// The words in a row don't take a press themselves, and the row does. This far up, and never something that fills much of the window: that would be the page.
private let mostUp = 4, mostOfWindow: CGFloat = 0.25

func actions(of element: AXUIElement) -> [String] {
  var all: CFArray?
  return AXUIElementCopyActionNames(element, &all) == .success ? all as? [String] ?? [] : []
}
func isOn(_ element: AXUIElement) -> Bool { read(element, kAXEnabledAttribute) as? Bool ?? true }
func area(_ frame: CGRect?) -> CGFloat { frame.map { max(1, $0.width * $0.height) } ?? 1 }

/// What really takes the press.
func pressable(from element: AXUIElement, in window: AXUIElement) -> AXUIElement? {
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

func nameOf(_ element: AXUIElement) -> String { [kAXTitleAttribute, kAXDescriptionAttribute, kAXValueAttribute].compactMap { textOf(element, $0) }.first { !$0.isEmpty } ?? "" }
/// Its whole name: what it calls itself, and every word that stands in it. A link that says "Delete this chat" can be found by "this chat", and is still that link.
func whole(_ element: AXUIElement) -> String {
  let own = nameOf(element).trimmed, inside = texts(under: read(element, kAXChildrenAttribute) as? [AXUIElement] ?? [], atMost: mostPressable).0.map(\.words).joined().trimmed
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

private let listed: Set<String> = [kAXListRole, kAXTableRole, kAXOutlineRole, kAXRowRole, kAXScrollAreaRole, "AXContentList", "AXApplicationLog", "AXDefinitionList"]
/// From it up to its window.
func up(from element: AXUIElement) -> [AXUIElement] {
  var all: [AXUIElement] = [], now: AXUIElement? = element
  while let here = now, all.count < 140, textOf(here, kAXRoleAttribute) != kAXWindowRole { all.append(here); now = part(kAXParentAttribute, of: here) }
  return all
}
/// A list of its own in there. The page, and everything around it, scrolls too, and that makes it no list.
private let rows = listed.subtracting([kAXScrollAreaRole])
func isInList(_ way: [AXUIElement]) -> Bool { way.prefix { textOf($0, kAXRoleAttribute) != "AXWebArea" }.contains { one in [kAXRoleAttribute, kAXSubroleAttribute].contains { textOf(one, $0).map(rows.contains) ?? false } } }
private func isListed(_ one: AXUIElement) -> Bool { [kAXRoleAttribute, kAXSubroleAttribute].contains { textOf(one, $0).map(listed.contains) ?? false } }
/// The name stands on top of the chat this belongs to. In a group, "Dad" stands over every message of Dad's too, and that says nothing about who reads it.
/// So it has to be in a low strip of its own, in no list, with nothing over it. Where that can't be seen, nobody is named.
/// `row`: it only stands beside the button, in the same row of a list. That says which row, and not who it goes to: "Sam", and "Join" beside him, in the family's chat.
enum Stood { case onTop, row }
func standing(_ name: Seen, of its: AXUIElement, isBox: Bool, among all: [Seen]) -> Stood? {
  guard let element = name.parts.first?.element, let at = name.frame, let there = frame(of: its) else { return nil }
  let below = up(from: its), mine = up(from: element)
  guard let meets = mine.firstIndex(where: { one in below.contains { isSame($0, one) } }), let both = frame(of: mine[meets]) else { return nil }
  guard !mine[..<meets].contains(where: isListed) else { return nil }
  if isBox {
    guard at.maxY <= there.minY + hardlyMoved, meets > 0, let own = frame(of: mine[meets - 1]), own.height <= lowStrip else { return nil }
  } else {
    // The button is beside the name: "Dad", and "Voice call" in the same strip.
    guard both.height <= lowStrip else { return nil }
    if isInList(Array(mine[meets...])) { return .row }
  }
  // What a browser has over its page isn't a part of it.
  let top = below.last { textOf($0, kAXRoleAttribute) == "AXWebArea" }.flatMap(frame(of:))?.minY ?? -.infinity
  let isUnder = all.contains { one in
    guard let other = one.frame, other.minY >= top - hardlyMoved else { return false }
    return other.maxY <= at.minY + hardlyMoved && other.minX < both.maxX && other.maxX > both.minX
  }
  return isUnder ? nil : .onTop
}
/// "(2) Dad | WhatsApp" is called Dad, in WhatsApp or on its page. "Dad - 60th birthday" is somebody else's chat.
func isCalled(_ title: String, _ name: String, in app: pid_t, on site: String?) -> Bool {
  let parts = { (words: String) in words.components(separatedBy: CharacterSet(charactersIn: "|–—•·")).flatMap { $0.components(separatedBy: " - ") }.map { onlyLetters($0).lowercased() }.filter { !$0.isEmpty } }
  let own = [NSRunningApplication(processIdentifier: app)?.localizedName.map { onlyLetters($0).lowercased() }].compactMap(\.self) + (site?.lowercased().components(separatedBy: ".") ?? []), wanted = parts(name)
  return !wanted.isEmpty && parts(title.replacingOccurrences(of: "^\\s*\\(\\d+\\+?\\)\\s*", with: "", options: .regularExpression)).filter { wanted.contains($0) || !own.contains($0) } == wanted
}
