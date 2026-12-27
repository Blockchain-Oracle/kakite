// Whether macOS lets us put text into an app.
@preconcurrency import ApplicationServices
import Foundation

/// Don't call this at launch: macOS 27.3 then lists us as "recently denied" before we've explained ourselves.
func mayInsert(into bundleId: String?, asking: Bool) -> Bool {
  var options: [CFString: Any] = [kAXTrustedCheckOptionPrompt.takeUnretainedValue(): asking]
  // New in macOS 27.3, where people can allow single apps. Looked up by name, so older systems and Xcodes work too.
  if let bundleId, let target = constant("kAXTrustedCheckOptionTargetBundleIdentifier") {
    options[target] = bundleId
  }
  return AXIsProcessTrustedWithOptions(options as CFDictionary)
}

private func constant(_ name: String) -> CFString? {
  let anyLibrary = UnsafeMutableRawPointer(bitPattern: -2)  // RTLD_DEFAULT
  return dlsym(anyLibrary, name)?.assumingMemoryBound(to: CFString.self).pointee
}
