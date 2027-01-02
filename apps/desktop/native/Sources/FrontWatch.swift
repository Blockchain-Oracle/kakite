// These events contain no window or field data. Only an opted-in, idle
// Kakite can ask about a place, after waiting for changes to settle.
import AppKit
@preconcurrency import ApplicationServices

@MainActor final class FrontWatch: NSObject {
  static let shared = FrontWatch()
  private var known = Set<String>()
  /// Whatever they open, and not only what Kakite knows something for.
  private var isEverywhere = false
  private var observer: AXObserver?
  private var watching: pid_t?

  func watch(_ apps: [String], everywhere: Bool) {
    let center = NSWorkspace.shared.notificationCenter
    center.removeObserver(self)
    stop()
    known = Set(apps)
    isEverywhere = everywhere
    guard isEverywhere || !known.isEmpty else { return }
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
    guard let front = inFront(), let bundle = front.bundleIdentifier, isEverywhere || known.contains(bundle), front.processIdentifier != getpid(), mayType(into: front.processIdentifier, asking: false) else { stop(); return }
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
  /// Anywhere they write, also in an app nothing is known about. But not in these: what's typed there is for a machine.
  let writing: Writing?
  struct Writing: Decodable { let notIn: [String] }
}
struct OfferPlace: Encodable {
  let pid: pid_t
  /// The one Kakite knows something for.
  let app: String?
  /// What they call it: the app, or the website it is in a browser.
  let name: String
}

let privateWindows = ["incognito", "inprivate", "private browsing", "private window", "privat", "privé", "privada", "anónimo", "無痕", "隐身", "プライベート"]
func isForMachines(_ app: NSRunningApplication, _ notIn: [String]) -> Bool {
  if let id = app.bundleIdentifier, notIn.contains(id) { return true }
  return app.bundleURL.flatMap(Bundle.init(url:))?.object(forInfoDictionaryKey: "LSApplicationCategoryType") as? String == "public.app-category.developer-tools"
}

/// The app in front, when nobody is in the middle of something there and it's none that's left out.
func atRest(_ never: Never, _ idle: Double) -> (pid: pid_t, app: NSRunningApplication, id: String)? {
  guard !isTypingHidden(),
    !CGEventSource.buttonState(.combinedSessionState, button: .left),
    [.keyDown, .scrollWheel, .leftMouseDragged].allSatisfy({ CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: $0) >= idle }),
    let pid = onMain({ inFront()?.processIdentifier }), pid != getpid(),
    let running = NSRunningApplication(processIdentifier: pid), let id = running.bundleIdentifier,
    mayType(into: pid, asking: false), leftOut(app: pid, by: never) == nil else { return nil }
  return (pid, running, id)
}

// Unlike a deliberate shortcut, this must not read a selection, label, text
// field, screenshot or message. A title is used locally for exclusions only.
func offerPlace(_ rules: OfferQuery) -> OfferPlace? {
  guard let (pid, running, id) = atRest(rules.never, rules.idle) else { return nil }
  let isInBrowser = rules.browsers.contains(id) || rules.writing != nil && isBrowser(pid)
  if let writing = rules.writing { guard !isForMachines(running, writing.notIn) else { return nil } }
  else if rules.apps[id] == nil, !isInBrowser { return nil }
  let owner = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(owner, patience)
  guard let window = part(kAXFocusedWindowAttribute, of: owner),
    let title = textOf(window, kAXTitleAttribute), !title.isEmpty || !isInBrowser,
    leftOut(window: title, by: rules.never) == nil,
    let focused = part(kAXFocusedUIElementAttribute, of: owner) else { return nil }
  let whereNow = cursor(in: focused)
  guard whereNow != .unknown, whereNow != .password, rules.writing == nil || whereNow == .box else { return nil }
  var app = rules.apps[id], name = running.localizedName ?? ""
  if isInBrowser {
    // A title alone isn't evidence of a website. Only a known host on
    // HTTPS can match. Don't walk into a page to look for an address.
    let document = textOf(window, kAXDocumentAttribute)
    let page = outerPage(around: focused)
    let location = document.flatMap(URL.init(string:)) ?? page
    guard location?.scheme == "https", let site = location?.host()?.lowercased(),
      document == nil || document.flatMap(URL.init(string:)) != nil,
      page == nil || (page?.scheme == "https" && page?.host()?.lowercased() == site),
      // What isn't on the page is the browser's own: an address, or a search.
      rules.writing == nil || page != nil,
      leftOut(site: site, by: rules.never) == nil,
      !privateWindows.contains(where: title.localizedCaseInsensitiveContains)
      else { return nil }
    app = rules.sites[site]
    name = site
  }
  guard rules.writing != nil || app != nil && (app != "notes" || whereNow == .box), !name.isEmpty, !isTypingHidden(),
    onMain({ inFront()?.processIdentifier }) == pid else { return nil }
  return OfferPlace(pid: pid, app: app, name: name)
}
