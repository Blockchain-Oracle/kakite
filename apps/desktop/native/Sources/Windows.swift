// Moves the windows of other apps, and puts them back where they were. Two beside each other, or one a little aside, so that somebody can stand beside it.
import AppKit
@preconcurrency import ApplicationServices

/* ---- two beside each other ---- */

/// `which`: this one time, so that putting it back never moves what was put somewhere for another request.
struct ToBeside: Decodable { let apps: [String], which: String }
struct Beside: Encodable { var done: [String] = [], why: String?, name: String? }
struct ToBefore: Decodable { let which: String? }
/// `left`: they were moved since, by hand or for another request, so they stay where they are.
struct AsBefore: Encodable { var done: [String] = [], left: [String] = [] }
private struct Moved { let window: AXUIElement, was: CGRect, app: String; var put = CGRect.zero }
private let mostBefore = 10
/// An app may round it, or can't be that narrow.
private let nearlyThere = 3.0
private let moving = DispatchQueue(label: "kakite.windows")
private nonisolated(unsafe) var before: [(which: String, all: [Moved])] = []

private func move(_ window: AXUIElement, to frame: CGRect) {
  var at = frame.origin, size = frame.size
  // Twice, because an app that can't be this narrow at the old place can be at the new one.
  for _ in 0..<2 {
    if let place = AXValueCreate(.cgPoint, &at) { AXUIElementSetAttributeValue(window, kAXPositionAttribute as CFString, place) }
    if let big = AXValueCreate(.cgSize, &size) { AXUIElementSetAttributeValue(window, kAXSizeAttribute as CFString, big) }
  }
}
/// What's free of the screen where it is. The Mac counts windows from the top, and screens from the bottom.
private func screenAround(_ window: CGRect) -> CGRect {
  let middle = CGPoint(x: window.midX, y: window.midY)
  return onMain {
    let all = NSScreen.screens, top = all.first?.frame.maxY ?? 0
    func turned(_ rect: CGRect) -> CGRect { CGRect(x: rect.minX, y: top - rect.maxY, width: rect.width, height: rect.height) }
    return turned((all.first { turned($0.frame).contains(middle) } ?? all[0]).visibleFrame)
  }
}
func beside(_ asked: ToBeside) -> Beside {
  moving.sync {
    let names = asked.apps
    var found: [Moved] = []
    for name in names {
      guard let app = onMain({ openApp(name) }) else { return Beside(why: "notThere", name: name) }
      let its = app.localizedName ?? name
      guard mayType(into: app.processIdentifier, asking: false) else { return Beside(why: "notAllowed", name: its) }
      onMain { _ = app.unhide() }
      let element = AXUIElementCreateApplication(app.processIdentifier)
      guard let window = part(kAXFocusedWindowAttribute, of: element) ?? part(kAXMainWindowAttribute, of: element), let was = frame(of: window) else { return Beside(why: "noWindow", name: its) }
      if (read(window, "AXFullScreen") as? Bool) == true || !canSet(window, kAXPositionAttribute) { return Beside(why: "wont", name: its) }
      found.append(Moved(window: window, was: was, app: its))
    }
    let screen = screenAround(found[0].was)
    let half = screen.width / 2
    for (i, one) in found.enumerated() {
      move(one.window, to: CGRect(x: screen.minX + half * Double(i), y: screen.minY, width: half, height: screen.height))
      found[i].put = frame(of: one.window) ?? .zero
    }
    before = before.suffix(mostBefore - 1) + [(asked.which, found)]
    for name in names.reversed() { onMain { _ = openApp(name)?.activate() } }
    return Beside(done: found.map(\.app))
  }
}
/// Without a name it's the last time.
func asBefore(_ asked: ToBefore) -> AsBefore {
  moving.sync {
    guard let at = asked.which.map({ which in before.lastIndex { $0.which == which } }) ?? before.indices.last else { return AsBefore() }
    var it = AsBefore()
    let mine = before.remove(at: at).all, later = before[at...].flatMap(\.all)
    for one in mine {
      // A later request can have put it on the very same spot, and then it only looks as if nobody moved it.
      guard !later.contains(where: { isSame($0.window, one.window) }), let now = frame(of: one.window), abs(now.minX - one.put.minX) < nearlyThere, abs(now.minY - one.put.minY) < nearlyThere, abs(now.width - one.put.width) < nearlyThere, abs(now.height - one.put.height) < nearlyThere else {
        it.left.append(one.app)
        continue
      }
      move(one.window, to: one.was)
      it.done.append(one.app)
    }
    return it
  }
}

/* ---- one of them makes room at the right ---- */

/// `lane`: so wide has to be free. `isTry`: only says what would happen.
struct ToMakeRoom: Decodable { let app: String, lane: Double, which: String, isTry: Bool }
/// `corner`: it fills the screen, can't be moved, or doesn't get this narrow. Then it stays exactly where it is.
enum MadeRoom: String, Encodable { case here, moves, corner }
func makeRoom(_ asked: ToMakeRoom) -> MadeRoom {
  moving.sync {
    guard let pid = NSRunningApplication.runningApplications(withBundleIdentifier: asked.app).first?.processIdentifier else { return .here }
    guard mayType(into: pid, asking: false) else { return .corner }
    let app = AXUIElementCreateApplication(pid), all = read(app, kAXWindowsAttribute) as? [AXUIElement] ?? []
    // A meeting has little windows of its own. The largest is the one with the people.
    let largest = all.compactMap { one in frame(of: one).map { (one, $0) } }.max { $0.1.width * $0.1.height < $1.1.width * $1.1.height }
    guard let (window, was) = largest else { return .here }
    let screen = screenAround(was), edge = screen.maxX - asked.lane
    if was.maxX <= edge + nearlyThere { return .here }
    guard (read(window, "AXFullScreen") as? Bool) != true, canSet(window, kAXPositionAttribute) else { return .corner }
    let width = min(was.width, edge - screen.minX)
    if width < was.width, !canSet(window, kAXSizeAttribute) { return .corner }
    if asked.isTry { return .moves }
    move(window, to: CGRect(x: min(was.minX, edge - width), y: was.minY, width: width, height: was.height))
    guard let now = frame(of: window), now.maxX <= edge + nearlyThere else {
      move(window, to: was)
      return .corner
    }
    before = before.suffix(mostBefore - 1) + [(asked.which, [Moved(window: window, was: was, app: asked.app, put: now)])]
    return .moves
  }
}
