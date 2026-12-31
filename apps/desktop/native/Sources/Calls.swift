// What tells a real call from other sound: a page with a call in it, and an app that keeps the Mac awake for one.
// Both are known on this Mac already. Nothing is heard here, no page is read, and an address never leaves the Mac.
import AppKit
import IOKit.pwr_mgt

/* ---- connected, also while muted ---- */

/// Somebody who joins muted may never use the microphone at all. Then this is the only sign of the call.
private let saysSo = ["webrtc has active peerconnections", "call in progress", "on a call"]
/// Zoom doesn't say why. It only keeps the screen on while there's a meeting.
private let zoom = "us.zoom.xos", keepsScreenOn = ["NoDisplaySleepAssertion", "PreventUserIdleDisplaySleep"]
/// Who keeps the Mac awake for a call right now.
func connected(_ idOf: (pid_t) -> String?) -> Set<String> {
  var held: Unmanaged<CFDictionary>?
  guard IOPMCopyAssertionsByProcess(&held) == kIOReturnSuccess, let all = held?.takeRetainedValue() as? [NSNumber: [[String: Any]]] else { return [] }
  var found = Set<String>()
  for (pid, reasons) in all {
    let names = reasons.compactMap { ($0[kIOPMAssertionNameKey] as? String)?.lowercased() }
    let isCall = names.contains { name in saysSo.contains { name.contains($0) } }
    let isOn = reasons.contains { keepsScreenOn.contains($0[kIOPMAssertionTypeKey] as? String ?? "") }
    guard isCall || isOn, let id = idOf(pid.int32Value) else { continue }
    if isCall || id == zoom { found.insert(id) }
  }
  return found
}

/* ---- the page of each window ---- */

struct OpenPage: Encodable { let address: String?; let title: String; let isInFront: Bool }
private let mostWindows = 12, mostPieces = 400, howDeep = 40
/// A site that was installed as an app: `com.google.Chrome.app.` and 32 letters, or one of Safari's.
private func isWebApp(_ id: String) -> Bool { id.range(of: #"\.app\.[a-p]{32}$|^com\.apple\.Safari\.WebApp\."#, options: .regularExpression) != nil }

/// What's open in each window of a browser. All of them, because a call often stands behind something else. `nil`: it isn't a browser.
/// Only the tab in front of each window can be seen without asking anybody for more.
func openPages(in app: String) -> [OpenPage]? {
  guard let its = NSRunningApplication.runningApplications(withBundleIdentifier: app).first else { return nil }
  let pid = its.processIdentifier
  guard isWebApp(app) || isBrowser(pid) else { return nil }
  guard mayType(into: pid, asking: false) else { return [] }
  let owner = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(owner, patience)
  let windows = read(owner, kAXWindowsAttribute) as? [AXUIElement] ?? []
  // The browser may be behind another app. Then it still says which of its own windows was in front.
  let front = part(kAXFocusedWindowAttribute, of: owner) ?? part(kAXMainWindowAttribute, of: owner) ?? windows.first
  return windows.prefix(mostWindows).map { window in
    AXUIElementSetMessagingTimeout(window, patience)
    return OpenPage(
      address: textOf(window, kAXDocumentAttribute) ?? addressIn(window),
      title: textOf(window, kAXTitleAttribute) ?? "",
      isInFront: front.map { CFEqual($0, window) } ?? false
    )
  }
}
/// The nearest page, level by level. It never goes inside one.
private func addressIn(_ window: AXUIElement) -> String? {
  var level = [window], seen = 0
  for _ in 0..<howDeep {
    var next: [AXUIElement] = []
    for one in level {
      seen += 1
      if seen > mostPieces { return nil }
      if textOf(one, kAXRoleAttribute) == "AXWebArea" { return (read(one, kAXURLAttribute) as? URL)?.absoluteString }
      next += read(one, kAXChildrenAttribute) as? [AXUIElement] ?? []
    }
    if next.isEmpty { return nil }
    level = next
  }
  return nil
}
