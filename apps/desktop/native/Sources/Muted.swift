// The microphone button of a meeting in another app: what it's called right now, and one press on it. Which words mean what is decided in core/talk/ways/muted.ts, and comes along with the question.
// Nothing else of the meeting is read, and nothing of it is kept.
import AppKit
@preconcurrency import ApplicationServices

/// `page`: in a browser only this one counts. A video in another tab has such a button too.
struct MuteAsked: Decodable { let app: String, page: String?, muted: [String], open: [String] }
struct MuteButton: Encodable { let name: String; var isPressed: Bool? }

private let pressed: Set<String> = [kAXButtonRole, kAXCheckBoxRole, kAXMenuButtonRole, kAXPopUpButtonRole, kAXRadioButtonRole]
private let mostPieces = 5_000, longest: TimeInterval = 0.8, changesWithin: TimeInterval = 1.5
/// A meeting is never waited for by anything else in Kakite.
private let asking = DispatchQueue(label: "kakite.muted", qos: .userInitiated)
/// The one that was found. It's asked first, so the same question a second later costs nothing. Only touched on `asking`.
private nonisolated(unsafe) var found: (app: pid_t, button: AXUIElement)?

private func anyOf(_ all: [String]) -> (String) -> Bool {
  let its = all.compactMap { try? NSRegularExpression(pattern: $0, options: .caseInsensitive) }
  return { name in
    let all = NSRange(name.startIndex..., in: name)
    return its.contains { $0.firstMatch(in: name, range: all) != nil }
  }
}
private func buttonAs(_ element: AXUIElement, _ isIt: (String) -> Bool) -> MuteButton? {
  let names = [kAXTitleAttribute, kAXDescriptionAttribute, kAXHelpAttribute].compactMap { textOf(element, $0)?.trimmed }.filter { !$0.isEmpty }
  guard let name = names.first(where: isIt) else { return nil }
  let staysDown = textOf(element, kAXRoleAttribute) == kAXCheckBoxRole || ["AXToggle", "AXSwitch"].contains(textOf(element, kAXSubroleAttribute) ?? "")
  return MuteButton(name: name, isPressed: staysDown ? (read(element, kAXValueAttribute) as? NSNumber)?.boolValue : nil)
}

/// Level by level, and it gives up in time. A page isn't gone into when it's another one.
private func search(_ start: [AXUIElement], page: String?, isIt: (String) -> Bool) -> (AXUIElement, MuteButton)? {
  let until = Date(timeIntervalSinceNow: longest)
  var level = start, seen = 0
  while !level.isEmpty {
    var next: [AXUIElement] = []
    for one in level {
      seen += 1
      if seen > mostPieces || Date() > until { return nil }
      AXUIElementSetMessagingTimeout(one, patience)
      let role = textOf(one, kAXRoleAttribute) ?? ""
      if pressed.contains(role) || role == kAXMenuItemRole, let its = buttonAs(one, isIt) { return (one, its) }
      if role == "AXWebArea", let page, let here = (read(one, kAXURLAttribute) as? URL)?.absoluteString, !here.hasPrefix(page) { continue }
      next += read(one, kAXChildrenAttribute) as? [AXUIElement] ?? []
    }
    level = next
  }
  return nil
}

private func find(_ asked: MuteAsked) -> (AXUIElement, MuteButton)? {
  guard let pid = NSRunningApplication.runningApplications(withBundleIdentifier: asked.app).first?.processIdentifier, mayType(into: pid, asking: false) else { return nil }
  let says = anyOf(asked.muted + asked.open)
  if let was = found, was.app == pid, let its = buttonAs(was.button, says) { return (was.button, its) }
  found = nil
  let app = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(app, patience)
  // The menu is there even when the window is somewhere else. A browser's menu is about the browser.
  let menu = asked.page == nil ? part(kAXMenuBarAttribute, of: app).map { [$0] } ?? [] : []
  guard let its = search(menu, page: nil, isIt: says) ?? search(read(app, kAXWindowsAttribute) as? [AXUIElement] ?? [], page: asked.page, isIt: says) else { return nil }
  found = (pid, its.0)
  return its
}

func muteButton(_ asked: MuteAsked) -> MuteButton? { asking.sync { find(asked)?.1 } }

/// Only while it says that they're muted. What the button says afterwards is the answer, because a press that "failed" can have worked.
func unmute(_ asked: MuteAsked) -> MuteButton? {
  asking.sync {
    let saysMuted = anyOf(asked.muted)
    func isMuted(_ its: MuteButton) -> Bool { saysMuted(its.name) || its.isPressed == true }
    guard let (button, its) = find(asked) else { return nil }
    guard isMuted(its) else { return its }
    AXUIElementPerformAction(button, kAXPressAction as CFString)
    let until = Date(timeIntervalSinceNow: changesWithin)
    while Date() < until {
      Thread.sleep(forTimeInterval: looksEvery)
      if let now = find(asked)?.1, !isMuted(now) { return now }
    }
    return find(asked)?.1
  }
}
