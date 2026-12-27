// Someone picks up a video in another app. Our panel lets everything through to the app underneath, so macOS never offers it the file:
// it has to hear about it here, and only then does it hold still to be dropped on. Watching the mouse needs no permission.
import AppKit
import UniformTypeIdentifiers

@MainActor final class VideoDrags {
  static let shared = VideoDrags()
  private let carried = NSPasteboard(name: .drag)
  /// The clipboard for dragging is never emptied, so what's on it only counts once it changed after the press.
  private var before = 0
  private var isCarrying = false
  private var monitor: Any?

  func watch(_ tell: @escaping Tell) {
    guard monitor == nil else { return }
    before = carried.changeCount
    monitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .leftMouseDragged, .leftMouseUp]) { [weak self] event in
      MainActor.assumeIsolated { self?.hear(event.type, tell) }
    }
  }

  private func hear(_ type: NSEvent.EventType, _ tell: Tell) {
    if type == .leftMouseDragged {
      guard !isCarrying, carried.changeCount != before else { return }
      before = carried.changeCount
      isCarrying = holdsVideo()
      if isCarrying { say(.video(isCarried: true), to: tell) }
      return
    }
    if isCarrying { say(.video(isCarried: false), to: tell) }
    isCarrying = false
    before = carried.changeCount
  }

  private func holdsVideo() -> Bool {
    carried.canReadObject(
      forClasses: [NSURL.self],
      options: [.urlReadingFileURLsOnly: true, .urlReadingContentsConformToTypes: [UTType.movie.identifier]])
  }
}
