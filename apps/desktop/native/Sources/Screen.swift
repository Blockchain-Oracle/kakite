// The camera housing at the top of a Mac's screen, our own window over everything, and the next click in another app.
import AppKit

/// Display mirroring includes the source display. A screen shared inside a meeting
/// app does not have to be mirrored, so this can never clear the menu choice.
@MainActor final class Mirroring {
  static let shared = Mirroring()
  private var watcher: NSObjectProtocol?

  func watch() -> Bool {
    if watcher == nil {
      watcher = NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { _ in
        MainActor.assumeIsolated { tell(.mirroring(on: Self.active())) }
      }
    }
    return Self.active()
  }

  private static func active() -> Bool {
    var count: UInt32 = 0
    guard CGGetOnlineDisplayList(0, nil, &count) == .success, count > 0 else { return true }
    var displays = [CGDirectDisplayID](repeating: 0, count: Int(count))
    let capacity = count
    guard CGGetOnlineDisplayList(capacity, &displays, &count) == .success, count > 0 else { return true }
    return displays.prefix(Int(count)).contains { CGDisplayIsInMirrorSet($0) != 0 }
  }
}

struct Housing: Encodable {
  /// The same number Electron uses for this screen.
  let screen: UInt32
  let width: Double
  let height: Double
}

@MainActor func housings() -> [Housing] {
  NSScreen.screens.compactMap { screen in
    guard let left = screen.auxiliaryTopLeftArea, let right = screen.auxiliaryTopRightArea, let number = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber else { return nil }
    return Housing(screen: number.uint32Value, width: right.minX - left.maxX, height: screen.safeAreaInsets.top)
  }
}

/// On macOS 27 a click on a panel can still bring our app to the front, and then the cursor is gone from where they were writing.
/// What stops it has no public name, so it's only used where it exists.
@MainActor func keepInBackground(windowOf view: UInt) -> Bool {
  guard let place = UnsafeRawPointer(bitPattern: view), let window = Unmanaged<NSView>.fromOpaque(place).takeUnretainedValue().window else { return false }
  window.styleMask.insert(.nonactivatingPanel)
  window.canHide = false
  let setting = NSSelectorFromString("_setPreventsActivation:")
  guard window.responds(to: setting), let method = window.method(for: setting) else { return false }
  typealias Set = @convention(c) (NSObject, Selector, ObjCBool) -> Void
  unsafeBitCast(method, to: Set.self)(window, setting, true)
  return true
}

/// While words wait for a box. The Mac tells about clicks in other apps without a permission, and only that there was one.
@MainActor final class Clicks {
  static let shared = Clicks()
  private var watcher: Any?
  func watch(_ isOn: Bool) {
    if let watcher { NSEvent.removeMonitor(watcher) }
    watcher = isOn ? NSEvent.addGlobalMonitorForEvents(matching: .leftMouseUp) { _ in tell(.click) } : nil
  }
}

/// While something is drawn over a window: what's under it moves away. The Mac tells this without a permission too.
@MainActor final class Scrolls {
  static let shared = Scrolls()
  private var watcher: Any?, far: CGFloat = 0
  /// Resting two fingers on it isn't scrolling yet.
  private let enough: CGFloat = 6
  func watch(_ isOn: Bool) {
    if let watcher { NSEvent.removeMonitor(watcher) }
    far = 0
    watcher = isOn ? NSEvent.addGlobalMonitorForEvents(matching: .scrollWheel) { [weak self] event in MainActor.assumeIsolated { self?.moved(abs(event.scrollingDeltaX) + abs(event.scrollingDeltaY)) } } : nil
  }
  private func moved(_ by: CGFloat) {
    far += by
    guard far > enough, watcher != nil else { return }
    watch(false)
    tell(.scroll)
  }
}
