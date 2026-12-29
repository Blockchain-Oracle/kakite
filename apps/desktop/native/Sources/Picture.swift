// A picture of one window, for what has no words to read, or when it's about how something looks.
// The Mac's own list of windows needs no permission: whoever picks one there has shown it to Kakite, once. If the Mac lets us see the screen anyway, nobody has to pick.
import AppKit
import CoreImage
@preconcurrency import ApplicationServices
@preconcurrency import ScreenCaptureKit

private let longestSide: CGFloat = 1_920, quality = 0.82
private let firstFrameWithin: TimeInterval = 5
/// They may have to look for it. After this long they've walked away.
private let picksWithin: TimeInterval = 90

struct Picture: Encodable {
  /// Where the window is on the screen: x, y, width, height.
  let frame: [Double]
  let width: Int
  let height: Int
  let title: String?
  /// A JPEG, or a PNG when it's to be kept.
  let base64: String
  enum CodingKeys: String, CodingKey { case frame, width, height, title, base64 = "picture" }
}
struct PictureOf: Decodable {
  /// Ask them which one, with the Mac's own list.
  let picks: Bool
  /// It's for them to keep, so nothing is made smaller.
  let keeps: Bool
  /// Nil when it doesn't leave this Mac.
  let never: Never?
}
struct Pictured: Encodable { var picture: Picture?; var why: String?; var leftOut: LeftOut?; /** They chose it in the Mac's own list. */ var isPicked = false }

/// Carried from one thread to another, one at a time.
private struct Carried<It>: @unchecked Sendable { let it: It }
private final class Box<It>: @unchecked Sendable {
  private var it: It?
  private let filled = DispatchSemaphore(value: 0), lock = NSLock()
  func put(_ new: It) { if lock.withLock({ if it != nil { return false }; it = new; return true }) { filled.signal() } }
  func wait(_ time: TimeInterval) -> It? { _ = filled.wait(timeout: .now() + time); return lock.withLock { it } }
}

/// Never on the main thread: it waits.
func picture(_ asked: PictureOf) -> Pictured {
  if CGPreflightScreenCaptureAccess(), let was = line.sync(execute: { held.flatMap { held in held.window.flatMap { window in frame(of: window).map { (app: held.app, frame: $0) } } } }) {
    // They may have gone to another page since its words were read. So it's asked again, right before and right after.
    let before = asked.never.map(whatIsThere)
    if let why = before?.leftOut { return Pictured(leftOut: why) }
    if before?.isSure ?? true {
      guard let filter = window(of: was.app, at: was.frame) else { return Pictured(why: "nothing") }
      let made = shot(filter, was.frame, title: before?.title, asked), after = asked.never.map(whatIsThere)
      if let why = after?.leftOut { return Pictured(leftOut: why) }
      if after?.isSure ?? true, after?.title == before?.title { return Pictured(picture: made, why: "nothing") }
    }
    // Nobody can say what page that is. Then they show it themselves.
  }
  guard asked.picks else { return Pictured(why: "picture") }
  guard let filter = picked(never: asked.never) else { return Pictured(why: "closed") }
  return Pictured(picture: shot(filter, filter.contentRect, title: nil, asked), why: "nothing", isPicked: true)
}

private func window(of app: pid_t, at frame: CGRect) -> SCContentFilter? {
  let found = Box<Carried<SCContentFilter?>>()
  SCShareableContent.getExcludingDesktopWindows(true, onScreenWindowsOnly: true) { content, _ in
    let its = content?.windows.filter { $0.owningApplication?.processID == app } ?? []
    let far = { (one: SCWindow) in abs(one.frame.minX - frame.minX) + abs(one.frame.minY - frame.minY) + abs(one.frame.width - frame.width) + abs(one.frame.height - frame.height) }
    found.put(Carried(it: its.min { far($0) < far($1) }.map(SCContentFilter.init(desktopIndependentWindow:))))
  }
  return found.wait(firstFrameWithin)?.it
}

/* ---- the Mac's own list of windows ---- */

private final class Picks: NSObject, SCContentSharingPickerObserver, @unchecked Sendable {
  let found = Box<Carried<SCContentFilter?>>()
  func contentSharingPicker(_ picker: SCContentSharingPicker, didCancelFor stream: SCStream?) { found.put(Carried(it: nil)) }
  func contentSharingPicker(_ picker: SCContentSharingPicker, didUpdateWith filter: SCContentFilter, for stream: SCStream?) { found.put(Carried(it: filter)) }
  func contentSharingPickerStartDidFailWithError(_ error: any Error) { found.put(Carried(it: nil)) }
}

/// The apps Kakite never looks at aren't in the list either. A page in their browser is: they see it, and choose to show it.
private func picked(never: Never?) -> SCContentFilter? {
  let picks = Picks()
  onMain {
    let picker = SCContentSharingPicker.shared
    var only = SCContentSharingPickerConfiguration()
    only.allowedPickerModes = .singleWindow
    only.allowsChangingSelectedContent = false
    let leftOut = never.map { never in NSWorkspace.shared.runningApplications.filter { KakiteMac.leftOut(app: $0.processIdentifier, by: never) != nil }.compactMap(\.bundleIdentifier) } ?? []
    // Kakite itself isn't what they mean.
    only.excludedBundleIDs = [Bundle.main.bundleIdentifier].compactMap { $0 } + leftOut
    picker.defaultConfiguration = only
    picker.add(picks)
    picker.isActive = true
    picker.present(using: .window)
  }
  let filter = picks.found.wait(picksWithin)?.it
  onMain {
    SCContentSharingPicker.shared.remove(picks)
    SCContentSharingPicker.shared.isActive = false
  }
  return filter
}

/* ---- one picture ---- */

private final class First: NSObject, SCStreamOutput, @unchecked Sendable {
  let frame = Box<Carried<CGImage?>>()
  func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
    // The first ones can be empty.
    guard type == .screen, let about = (CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first,
      let status = about[.status] as? Int, status == SCFrameStatus.complete.rawValue, let pixels = CMSampleBufferGetImageBuffer(sample) else { return }
    let image = CIImage(cvImageBuffer: pixels)
    frame.put(Carried(it: CIContext().createCGImage(image, from: image.extent)))
  }
}

/// The first picture of a stream. That's the way that's known to work with a window somebody picked, and no permission.
private func shot(_ filter: SCContentFilter, _ frame: CGRect, title: String?, _ asked: PictureOf) -> Picture? {
  let real = CGFloat(filter.pointPixelScale), wide = frame.width * real, high = frame.height * real
  guard wide > 1, high > 1 else { return nil }
  let smaller = asked.keeps ? 1 : min(1, longestSide / max(wide, high)), how = SCStreamConfiguration()
  how.width = Int(wide * smaller)
  how.height = Int(high * smaller)
  how.showsCursor = false
  how.ignoreShadowsSingleWindow = true
  let first = First(), stream = SCStream(filter: filter, configuration: how, delegate: nil)
  guard (try? stream.addStreamOutput(first, type: .screen, sampleHandlerQueue: DispatchQueue(label: "picture"))) != nil else { return nil }
  stream.startCapture { error in if error != nil { first.frame.put(Carried(it: nil)) } }
  let image = first.frame.wait(firstFrameWithin)?.it
  stream.stopCapture { _ in }
  guard let image else { return nil }
  let made = NSBitmapImageRep(cgImage: image)
  guard let data = asked.keeps ? made.representation(using: .png, properties: [:]) : made.representation(using: .jpeg, properties: [.compressionFactor: quality]) else { return nil }
  return Picture(frame: list(frame), width: image.width, height: image.height, title: title.flatMap { $0.isEmpty ? nil : $0 }, base64: data.base64EncodedString())
}
