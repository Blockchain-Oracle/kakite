// Whether the Mac lets us write in an app.
import AppKit
@preconcurrency import ApplicationServices

/// Only asked once somebody wants it: macOS 27.3 lists an app that asks too early as "recently denied", before it could explain itself.
func mayType(into app: pid_t, asking: Bool) -> Bool {
  var options: [CFString: Any] = [kAXTrustedCheckOptionPrompt.takeUnretainedValue(): asking]
  // New in 27.3, where people allow single apps. It's looked up by name, so older Macs work too.
  if let id = NSRunningApplication(processIdentifier: app)?.bundleIdentifier, let target = constant("kAXTrustedCheckOptionTargetBundleIdentifier") {
    options[target] = id
  }
  return AXIsProcessTrustedWithOptions(options as CFDictionary)
}

private func constant(_ name: String) -> CFString? {
  let anyLibrary = UnsafeMutableRawPointer(bitPattern: -2)  // RTLD_DEFAULT
  return dlsym(anyLibrary, name)?.assumingMemoryBound(to: CFString.self).pointee
}
