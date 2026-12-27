// The person's clipboard, borrowed for a moment to paste something for them, and given back as it was.
import AppKit
import Carbon.HIToolbox

private let waitForRead: DispatchTimeInterval = .seconds(3)
/// Of several in a row. One that isn't asked for by then is typed instead.
private let waitForOneOfMany: DispatchTimeInterval = .milliseconds(900)
// Chromium reads twice, so the old clipboard comes back only after a pause.
private let restoreDelay: TimeInterval = 0.45
/// One at a time: two of these at once would each put back the other's clipboard.
let clipboardLine = DispatchQueue(label: "clipboard")
private let transient = NSPasteboard.PasteboardType("org.nspasteboard.TransientType")

func onMain<Value: Sendable>(_ work: @MainActor () -> Value) -> Value {
  DispatchQueue.main.sync { MainActor.assumeIsolated(work) }
}

/// What's carried over the clipboard: words, or a video as a file.
enum Carried {
  case text(String)
  case file(URL)

  var type: NSPasteboard.PasteboardType {
    switch self {
    case .text: .string
    case .file: .fileURL
    }
  }
  var value: String {
    switch self {
    case .text(let text): text
    case .file(let url): url.absoluteString
    }
  }
}

/// Hands it over only when an app asks for it. Being asked after the keys went out is the receipt.
/// A promised file can be opened by a sandboxed app too: macOS gives it leave at the moment it asks (checked 2026-12-26).
private final class Handover: NSObject, NSPasteboardItemDataProvider, @unchecked Sendable {
  private let text: String
  private let lock = NSLock()
  private var keysSent = false
  let read = DispatchSemaphore(value: 0)

  init(_ carried: Carried) { text = carried.value }

  func markKeysSent() { lock.withLock { keysSent = true } }

  func pasteboard(
    _ pasteboard: NSPasteboard?, item: NSPasteboardItem,
    provideDataForType type: NSPasteboard.PasteboardType
  ) {
    item.setString(text, forType: type)
    // A read before the keys is a clipboard manager looking, not the app pasting.
    if lock.withLock({ keysSent }) { read.signal() }
  }
}

typealias SavedClipboard = [[NSPasteboard.PasteboardType: Data]]

@MainActor func saveClipboard(_ board: NSPasteboard) -> SavedClipboard {
  (board.pasteboardItems ?? []).map { item in
    Dictionary(uniqueKeysWithValues: item.types.compactMap { type in item.data(forType: type).map { (type, $0) } })
  }
}

@MainActor func restoreClipboard(_ board: NSPasteboard, to saved: SavedClipboard) {
  board.clearContents()
  board.writeObjects(
    saved.map { types in
      let item = NSPasteboardItem()
      for (type, data) in types { item.setData(data, forType: type) }
      return item
    })
}

/// Left on the clipboard for the person to paste.
@MainActor func copy(fileAt path: String) {
  let board = NSPasteboard.general
  board.prepareForNewContents(with: .currentHostOnly)
  board.writeObjects([URL(fileURLWithPath: path) as NSURL])
}

/// Puts it on the clipboard as a promise, and says which number the clipboard had then.
@MainActor private func offer(_ promise: Handover, as type: NSPasteboard.PasteboardType) -> Int {
  let board = NSPasteboard.general
  // Only this Mac: something signed shouldn't appear on the person's other devices.
  board.prepareForNewContents(with: .currentHostOnly)
  let item = NSPasteboardItem()
  item.setDataProvider(promise, forTypes: [type])
  item.setString("", forType: transient)
  board.writeObjects([item])
  return board.changeCount
}

func paste(_ carried: Carried) -> InsertResult {
  guard let keyV = onMain({ keyCode(for: "v") }) else { return .failed }
  let promise = Handover(carried)
  let (saved, ours) = onMain {
    let board = NSPasteboard.general
    let saved = saveClipboard(board)
    return (saved, offer(promise, as: carried.type))
  }

  promise.markKeysSent()
  guard press(keyV, with: .maskCommand) else {
    onMain { restoreClipboard(.general, to: saved) }
    return .failed
  }
  let taken = promise.read.wait(timeout: .now() + waitForRead) == .success
  if taken { Thread.sleep(forTimeInterval: restoreDelay) }

  onMain {
    let board = NSPasteboard.general
    guard board.changeCount == ours else { return }  // The person copied something meanwhile.
    if taken {
      restoreClipboard(board, to: saved)
    } else {
      board.clearContents()
      board.setString(carried.value, forType: carried.type)
    }
  }
  return taken ? .taken : .notTaken
}

/// Several pastes in a row. Their clipboard is put away before the first and comes back after the last.
/// Each one says whether the app asked for it.
func withPastes<Answer>(into app: pid_t, _ work: (_ paste: (String) -> Bool) -> Answer) -> Answer? {
  clipboardLine.sync {
    guard let keyV = onMain({ keyCode(for: "v") }) else { return nil }
    var saved = onMain { saveClipboard(.general) }
    var ours: Int?
    let answer = work { text in
      guard whyNot(app) == nil else { return false }
      let last = ours
      // Something they copied in between is what they get back.
      if let copied = onMain({ last != nil && NSPasteboard.general.changeCount != last ? saveClipboard(.general) : nil }) { saved = copied }
      let promise = Handover(.text(text))
      ours = onMain { offer(promise, as: .string) }
      promise.markKeysSent()
      return press(keyV, with: .maskCommand) && promise.read.wait(timeout: .now() + waitForOneOfMany) == .success
    }
    guard let last = ours else { return answer }
    Thread.sleep(forTimeInterval: restoreDelay)
    let back = saved
    onMain { if NSPasteboard.general.changeCount == last { restoreClipboard(.general, to: back) } }
    return answer
  }
}
