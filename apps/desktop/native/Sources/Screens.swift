// The camera housing at the top of a Mac's screen, as macOS measures it. Electron doesn't say.
import AppKit

struct Housing: Encodable {
  /// The same number Electron uses for this display.
  let display: UInt32
  let width: Double
  let height: Double
}

@MainActor func housings() -> [Housing] {
  NSScreen.screens.compactMap { screen in
    guard let left = screen.auxiliaryTopLeftArea, let right = screen.auxiliaryTopRightArea,
      let display = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber
    else { return nil }
    return Housing(display: display.uint32Value, width: right.minX - left.maxX, height: screen.safeAreaInsets.top)
  }
}

/// An app's own icon as a PNG, so the person knows at a glance where their words will go.
@MainActor func icon(of bundleId: String, size: Int) -> String? {
  guard let place = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleId) else { return nil }
  let icon = NSWorkspace.shared.icon(forFile: place.path)
  guard
    let bitmap = NSBitmapImageRep(
      bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
      isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
  else { return nil }
  NSGraphicsContext.saveGraphicsState()
  defer { NSGraphicsContext.restoreGraphicsState() }
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
  icon.draw(in: NSRect(x: 0, y: 0, width: size, height: size))
  return bitmap.representation(using: .png, properties: [:])?.base64EncodedString()
}

/// On macOS 27 a click on a panel can still bring our app to the front, and then the cursor is gone from where the person was writing.
/// The setting that stops it has no public name, so it's only used where it exists.
@MainActor func keepInBackground(windowOf view: UInt) -> Bool {
  guard let place = UnsafeRawPointer(bitPattern: view),
    let window = Unmanaged<NSView>.fromOpaque(place).takeUnretainedValue().window
  else { return false }
  window.styleMask.insert(.nonactivatingPanel)
  let setting = NSSelectorFromString("_setPreventsActivation:")
  guard window.responds(to: setting), let method = window.method(for: setting) else { return false }
  typealias Set = @convention(c) (NSObject, Selector, ObjCBool) -> Void
  unsafeBitCast(method, to: Set.self)(window, setting, true)
  return true
}
