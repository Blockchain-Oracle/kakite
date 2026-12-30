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

/// What goes in, in every form there is of it. An app takes the one it likes best.
struct Copied {
  let words: String
  var html: String?
  var rtf: String?
  var forms: [(NSPasteboard.PasteboardType, String)] { [(.rtf, rtf), (.html, html), (.string, words)].compactMap { type, text in text.map { (type, $0) } } }
}
/// `plain`: it only asked for the words, though there was more.
enum Taken { case no, plain, whole, moved }

/// Hands the words over only when an app asks for them. Being asked after the keys went out is the receipt.
private final class Promise: NSObject, NSPasteboardItemDataProvider, @unchecked Sendable {
  private let it: Copied
  private let lock = NSLock()
  private var isPasting = false, isWhole = false
  let asked = DispatchSemaphore(value: 0)

  init(_ it: Copied) { self.it = it }
  func startPasting() { lock.withLock { isPasting = true } }
  /// A browser asks for the words first, and for the rest a moment later.
  var taken: Taken { lock.withLock { isWhole || (it.html ?? it.rtf) == nil ? .whole : .plain } }

  func pasteboard(_ pasteboard: NSPasteboard?, item: NSPasteboardItem, provideDataForType type: NSPasteboard.PasteboardType) {
    guard let text = it.forms.first(where: { $0.0 == type })?.1 else { return }
    // RTF is letters of the oldest kind, and has its own way to write all others.
    item.setData(Data(text.utf8), forType: type)
    // Asked before the keys, it's a clipboard manager having a look.
    if lock.withLock({ if isPasting, type != .string { isWhole = true }; return isPasting }) { asked.signal() }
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
@MainActor func copy(_ it: Copied) {
  let board = NSPasteboard.general, item = NSPasteboardItem()
  board.prepareForNewContents(with: .currentHostOnly)
  for (type, text) in it.forms { item.setData(Data(text.utf8), forType: type) }
  board.writeObjects([item])
}
@MainActor func copy(_ words: String) { copy(Copied(words: words)) }

/// Command and V, once. Says if the app in front asked for it. If it didn't, it stays on the clipboard.
func paste(_ it: Copied, into app: pid_t? = nil, stillThere: () -> Bool = { true }) -> Taken {
  guard let keyV = onMain({ keyCode(for: "v") }) else {
    onMain { copy(it) }
    return .no
  }
  let promise = Promise(it)
  let (saved, ours) = onMain {
    let board = NSPasteboard.general, saved = save(board), item = NSPasteboardItem()
    board.prepareForNewContents(with: .currentHostOnly)
    item.setDataProvider(promise, forTypes: it.forms.map(\.0))
    item.setString("", forType: passing)
    board.writeObjects([item])
    return (saved, board.changeCount)
  }
  // Saving a clipboard can take time. The user may already be elsewhere.
  guard stillThere(), onMain({ NSPasteboard.general.changeCount == ours }) else {
    onMain { if NSPasteboard.general.changeCount == ours { giveBack(saved, to: .general) } }
    return .moved
  }
  promise.startPasting()
  let isTaken = press(keyV, with: .maskCommand, into: app) && promise.asked.wait(timeout: .now() + askedWithin) == .success
  if isTaken { Thread.sleep(forTimeInterval: giveBackAfter) }
  onMain {
    // They copied something themselves meanwhile: that's theirs.
    guard NSPasteboard.general.changeCount == ours else { return }
    if isTaken { giveBack(saved, to: .general) } else { copy(it) }
  }
  return isTaken ? promise.taken : .no
}
