// The person's clipboard, borrowed for a moment to paste something for them, and given back as it was.
import AppKit
import Carbon.HIToolbox

private let askedWithin: DispatchTimeInterval = .seconds(3)
/// Some apps ask twice, so the old clipboard only comes back after a pause.
private let giveBackAfter: TimeInterval = 0.45
/// One at a time: two at once would each put back the other's clipboard.
let clipboardLine = DispatchQueue(label: "clipboard")
/// Tells clipboard managers to leave it alone.
private let passing = NSPasteboard.PasteboardType("org.nspasteboard.TransientType")

/// Hands the words over only when an app asks for them. Being asked after the keys went out is the receipt.
private final class Promise: NSObject, NSPasteboardItemDataProvider, @unchecked Sendable {
  private let words: String
  private let lock = NSLock()
  private var isPasting = false
  let asked = DispatchSemaphore(value: 0)

  init(_ words: String) { self.words = words }
  func startPasting() { lock.withLock { isPasting = true } }

  func pasteboard(_ pasteboard: NSPasteboard?, item: NSPasteboardItem, provideDataForType type: NSPasteboard.PasteboardType) {
    item.setString(words, forType: type)
    // Asked before the keys, it's a clipboard manager having a look.
    if lock.withLock({ isPasting }) { asked.signal() }
  }
}

private typealias Saved = [[NSPasteboard.PasteboardType: Data]]

@MainActor private func save(_ board: NSPasteboard) -> Saved {
  (board.pasteboardItems ?? []).map { item in Dictionary(uniqueKeysWithValues: item.types.compactMap { type in item.data(forType: type).map { (type, $0) } }) }
}

@MainActor private func giveBack(_ saved: Saved, to board: NSPasteboard) {
  board.clearContents()
  board.writeObjects(
    saved.map { types in
      let item = NSPasteboardItem()
      for (type, data) in types { item.setData(data, forType: type) }
      return item
    })
}

/// Left there for the person. Only on this Mac: something signed shouldn't turn up on their other devices.
@MainActor func copy(_ words: String) {
  let board = NSPasteboard.general
  board.prepareForNewContents(with: .currentHostOnly)
  board.setString(words, forType: .string)
}

/// Command and V, once. True when the app in front asked for the words. If it didn't, they stay on the clipboard.
func paste(_ words: String) -> Bool {
  guard let keyV = onMain({ keyCode(for: "v") }) else {
    onMain { copy(words) }
    return false
  }
  let promise = Promise(words)
  let (saved, ours) = onMain {
    let board = NSPasteboard.general, saved = save(board), item = NSPasteboardItem()
    board.prepareForNewContents(with: .currentHostOnly)
    item.setDataProvider(promise, forTypes: [.string])
    item.setString("", forType: passing)
    board.writeObjects([item])
    return (saved, board.changeCount)
  }
  promise.startPasting()
  let isTaken = press(keyV, with: .maskCommand) && promise.asked.wait(timeout: .now() + askedWithin) == .success
  if isTaken { Thread.sleep(forTimeInterval: giveBackAfter) }
  onMain {
    // They copied something themselves meanwhile: that's theirs.
    guard NSPasteboard.general.changeCount == ours else { return }
    if isTaken { giveBack(saved, to: .general) } else { copy(words) }
  }
  return isTaken
}
