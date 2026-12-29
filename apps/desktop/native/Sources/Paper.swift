// On paper, with the Mac's own window for it: which printer, how many, which pages.
import AppKit
import PDFKit

struct OnPaper: Decodable {
  let path: String, name: String
  /// Kakite's window. The Mac's own comes down in it.
  let window: UInt
}

/// A PDF as it is, and a picture as one page of it. Nil for everything else.
@MainActor func onPaper(_ path: String, named name: String) -> NSPrintOperation? {
  let url = URL(fileURLWithPath: path)
  var document = PDFDocument(url: url)
  if document == nil, let image = NSImage(contentsOf: url), let page = PDFPage(image: image) {
    document = PDFDocument()
    document?.insert(page, at: 0)
  }
  guard let document, document.pageCount > 0, !document.isLocked, let info = NSPrintInfo.shared.copy() as? NSPrintInfo else { return nil }
  // As much of the sheet as this printer can reach.
  let room = info.imageablePageBounds, sheet = info.paperSize
  (info.leftMargin, info.bottomMargin) = (room.minX, room.minY)
  (info.rightMargin, info.topMargin) = (sheet.width - room.maxX, sheet.height - room.maxY)
  let work = document.printOperation(for: info, scalingMode: .pageScaleToFit, autoRotate: true)
  work?.jobTitle = name
  work?.printPanel.options.formUnion([.showsCopies, .showsPageRange, .showsPaperSize, .showsOrientation, .showsPreview])
  return work
}

/// It goes on by itself once their window is there.
func printThis(_ asked: OnPaper) -> Bool {
  onMain {
    guard let view = UnsafeRawPointer(bitPattern: asked.window).map({ Unmanaged<NSView>.fromOpaque($0).takeUnretainedValue() }), let window = view.window, let work = onPaper(asked.path, named: asked.name) else { return false }
    work.runModal(for: window, delegate: nil, didRun: nil, contextInfo: nil)
    return true
  }
}
