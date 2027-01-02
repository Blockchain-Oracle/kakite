// How much somebody types by hand, so Kakite can say once that they could sign it. Only how many: which keys they were never leaves this file, and isn't kept in it.
import AppKit
@preconcurrency import ApplicationServices

/// From the first key to the pause after the last one.
private struct Burst {
  var letters = 0, words = 0, signs = 0, gone = 0
  private var isInWord = false
  var isEmpty: Bool { letters + signs + gone == 0 }

  mutating func add(_ typed: String) {
    for one in typed {
      if one.isLetter {
        letters += 1
        isInWord = true
      } else if one.isWhitespace {
        if isInWord { words += 1 }
        isInWord = false
      } else {
        // "don’t" and "ten-year-old" go on.
        signs += 1
      }
    }
  }
}

@MainActor final class Typing {
  static let shared = Typing()
  /// So many seconds without a key are a pause.
  private var pause = 0.0
  /// Nobody presses more than that with one key. Somebody else's program put it in.
  private let mostInOne = 2
  private var watcher: Any?
  private var burst = Burst()
  private var timer: Timer?

  /// Nil: nobody listens any more.
  func watch(_ pause: Double?) {
    if let watcher { NSEvent.removeMonitor(watcher) }
    watcher = nil
    forget()
    guard let pause else { return }
    self.pause = pause
    watcher = NSEvent.addGlobalMonitorForEvents(matching: [.keyDown, .leftMouseDown]) { [weak self] event in self?.hear(event) }
  }
  private func forget() {
    timer?.invalidate()
    timer = nil
    burst = Burst()
  }

  private func hear(_ event: NSEvent) {
    // They click somewhere else. What they typed until now was for the box they were in.
    guard event.type == .keyDown else { return ends(isPause: false) }
    let isByHand = event.cgEvent?.getIntegerValueField(.eventSourceUnixProcessID) == 0
    guard isByHand, !isTypingHidden() else { return forget() }
    // A shortcut can open another box, or take the whole text out.
    guard event.modifierFlags.isDisjoint(with: [.command, .control]) else { return ends(isPause: false) }
    if timer == nil { begins() }
    let tab: UInt16 = 48, back: UInt16 = 51, aWord = 6
    if event.keyCode == tab { return ends(isPause: false) }
    if event.keyCode == back {
      burst.gone += event.modifierFlags.contains(.option) ? aWord : 1
    } else if !event.isARepeat, let typed = event.characters, typed.count <= mostInOne, !event.modifierFlags.contains(.function) {
      burst.add(typed)
    }
    timer?.invalidate()
    timer = Timer.scheduledTimer(withTimeInterval: pause, repeats: false) { [weak self] _ in MainActor.assumeIsolated { self?.ends(isPause: true) } }
  }
  private func begins() {
    tell(.typing)
    guard let app = inFront()?.processIdentifier, app != getpid() else { return }
    line.async { boxTypedIn = theBox(in: app) }
  }
  private func ends(isPause: Bool) {
    guard timer != nil else { return }
    let its = burst
    forget()
    guard !its.isEmpty else { return }
    line.async {
      guard let box = boxTypedIn, cursor(in: box) == .box else { return }
      let length = read(box, kAXNumberOfCharactersAttribute) as? Int
      tell(.typed(box: numberOf(box), length: length, letters: its.letters, words: its.words, signs: its.signs, gone: its.gone, isPause: isPause))
    }
  }
}

/// Only touched on `line`.
nonisolated(unsafe) private var boxTypedIn: AXUIElement?
nonisolated(unsafe) private var boxes: [(number: Int, box: AXUIElement)] = []
private let mostBoxes = 20

private func theBox(in app: pid_t) -> AXUIElement? {
  guard mayType(into: app, asking: false) else { return nil }
  let owner = AXUIElementCreateApplication(app)
  AXUIElementSetMessagingTimeout(owner, patience)
  return part(kAXFocusedUIElementAttribute, of: owner)
}
/// The same box has the same number for as long as it's there.
private func numberOf(_ box: AXUIElement) -> Int {
  if let known = boxes.first(where: { CFEqual($0.box, box) }) { return known.number }
  let number = (boxes.last?.number ?? 0) + 1
  boxes = Array(boxes.suffix(mostBoxes - 1)) + [(number, box)]
  return number
}
