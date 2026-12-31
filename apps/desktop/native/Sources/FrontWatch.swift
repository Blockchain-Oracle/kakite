// These events contain no window or field data. Only an opted-in, idle
// Kakite can ask about a place, after waiting for changes to settle.
import AppKit
@preconcurrency import ApplicationServices

@MainActor final class FrontWatch: NSObject {
  static let shared = FrontWatch()
  private var known = Set<String>()
  private var observer: AXObserver?
  private var watching: pid_t?

  func watch(_ apps: [String]) {
    let center = NSWorkspace.shared.notificationCenter
    center.removeObserver(self)
    stop()
    known = Set(apps)
    guard !known.isEmpty else { return }
    center.addObserver(self, selector: #selector(changed), name: NSWorkspace.didActivateApplicationNotification, object: nil)
    // No unsolicited suggestion about a window already open at launch.
    observe()
  }

  private func stop() {
    if let observer { CFRunLoopRemoveSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(observer), .commonModes) }
    observer = nil
    watching = nil
  }

  @objc private func changed() {
    tell(.foreground)
    observe()
  }

  private func observe() {
    guard let front = inFront(), let bundle = front.bundleIdentifier, known.contains(bundle), mayType(into: front.processIdentifier, asking: false) else { stop(); return }
    let pid = front.processIdentifier
    guard pid != watching else { return }
    stop()
    var value: AXObserver?
    guard AXObserverCreate(pid, { _, _, _, _ in tell(.foreground) }, &value) == .success, let value else { return }
    let app = AXUIElementCreateApplication(pid)
    AXUIElementSetMessagingTimeout(app, patience)
    for name in [kAXFocusedWindowChangedNotification, kAXFocusedUIElementChangedNotification, kAXTitleChangedNotification] {
      AXObserverAddNotification(value, app, name as CFString, nil)
    }
    observer = value
    watching = pid
    CFRunLoopAddSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(value), .commonModes)
  }
}

struct OfferQuery: Decodable {
  let never: Never
  let apps: [String: String]
  let browsers: [String]
  let sites: [String: String]
  let idle: Double
}
struct OfferPlace: Encodable {
  let pid: pid_t
  let app: String
}

// Unlike a deliberate shortcut, this must not read a selection, label, text
// field, screenshot or message. A title is used locally for exclusions only.
func offerPlace(_ rules: OfferQuery) -> OfferPlace? {
  guard !isTypingHidden(),
    !CGEventSource.buttonState(.combinedSessionState, button: .left),
    [.keyDown, .scrollWheel, .leftMouseDragged].allSatisfy({ CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: $0) >= rules.idle }),
    let pid = onMain({ inFront()?.processIdentifier }),
    let id = NSRunningApplication(processIdentifier: pid)?.bundleIdentifier,
    rules.apps[id] != nil || rules.browsers.contains(id), mayType(into: pid, asking: false), leftOut(app: pid, by: rules.never) == nil else { return nil }
  let owner = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(owner, patience)
  guard let window = part(kAXFocusedWindowAttribute, of: owner),
    let title = textOf(window, kAXTitleAttribute), !title.isEmpty,
    leftOut(window: title, by: rules.never) == nil,
    let focused = part(kAXFocusedUIElementAttribute, of: owner) else { return nil }
  let whereNow = cursor(in: focused)
  guard whereNow != .unknown, whereNow != .password else { return nil }
  var app = rules.apps[id]
  if rules.browsers.contains(id) {
    // A title alone isn't evidence of a website. Only a known host on
    // HTTPS can match. Don't walk into a page to look for an address.
    let document = textOf(window, kAXDocumentAttribute)
    let page = outerPage(around: focused)
    let location = document.flatMap(URL.init(string:)) ?? page
    guard location?.scheme == "https", let site = location?.host()?.lowercased(),
      document == nil || document.flatMap(URL.init(string:)) != nil,
      page == nil || (page?.scheme == "https" && page?.host()?.lowercased() == site),
      leftOut(site: site, by: rules.never) == nil,
      !["incognito", "inprivate", "private browsing", "private window", "privat", "privé", "privada", "anónimo", "無痕", "隐身", "プライベート"].contains(where: title.localizedCaseInsensitiveContains)
      else { return nil }
    app = rules.sites[site]
  }
  guard let app, app != "notes" || whereNow == .box, !isTypingHidden(),
    onMain({ inFront()?.processIdentifier }) == pid else { return nil }
  return OfferPlace(pid: pid, app: app)
}
