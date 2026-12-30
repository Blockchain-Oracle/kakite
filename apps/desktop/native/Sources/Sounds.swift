// Which apps use a microphone and which ones play something, right now. The Mac tells that without asking anybody, and nothing is heard here.
import AppKit
import CoreAudio

/// One app, with everything it runs. Hearing and playing at the same time is a call, in whatever app it is.
struct SoundApp: Encodable, Equatable {
  let id: String, name: String
  let hears: Bool, plays: Bool
  /// The microphones it uses at this moment.
  let microphones: [Device]
}
struct Device: Encodable, Equatable { let id: String, name: String }

/* ---- what the Mac's sound service says ---- */

func at(_ what: AudioObjectPropertySelector, _ side: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> AudioObjectPropertyAddress { .init(mSelector: what, mScope: side, mElement: kAudioObjectPropertyElementMain) }
let theMac = AudioObjectID(kAudioObjectSystemObject)

func number(_ of: AudioObjectID, _ what: AudioObjectPropertySelector) -> UInt32? {
  var its = at(what), value: UInt32 = 0, size = UInt32(MemoryLayout<UInt32>.size)
  return AudioObjectGetPropertyData(of, &its, 0, nil, &size, &value) == noErr ? value : nil
}
func words(_ of: AudioObjectID, _ what: AudioObjectPropertySelector) -> String? {
  var its = at(what), value: Unmanaged<CFString>?, size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
  return AudioObjectGetPropertyData(of, &its, 0, nil, &size, &value) == noErr ? value?.takeRetainedValue() as String? : nil
}
func objects(_ of: AudioObjectID, _ what: AudioObjectPropertySelector, _ side: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> [AudioObjectID] {
  var its = at(what, side), size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(of, &its, 0, nil, &size) == noErr, size > 0 else { return [] }
  var all = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
  guard AudioObjectGetPropertyData(of, &its, 0, nil, &size, &all) == noErr else { return [] }
  return Array(all.prefix(Int(size) / MemoryLayout<AudioObjectID>.size))
}
func deviceNamed(_ id: String) -> AudioObjectID? {
  var its = at(kAudioHardwarePropertyTranslateUIDToDevice), name = id as CFString, found: AudioObjectID = 0, size = UInt32(MemoryLayout<AudioObjectID>.size)
  let is_ = withUnsafeMutablePointer(to: &name) { AudioObjectGetPropertyData(theMac, &its, UInt32(MemoryLayout<CFString>.size), $0, &size, &found) }
  return is_ == noErr && found != kAudioObjectUnknown ? found : nil
}
func deviceOf(_ one: AudioObjectID) -> Device? { words(one, kAudioDevicePropertyDeviceUID).map { Device(id: $0, name: words(one, kAudioObjectPropertyName) ?? $0) } }

/* ---- whose it is ---- */

/// Safari's sound comes from programs that aren't inside Safari. The Mac knows who they work for, and a browser asks it the same way.
private let worksFor: (@convention(c) (pid_t) -> pid_t)? = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "responsibility_get_pid_responsible_for_pid").map { unsafeBitCast($0, to: (@convention(c) (pid_t) -> pid_t).self) }

/// FaceTime, and a call from your iPhone, are made by a part of the Mac that isn't an app.
private let callsOfTheMac = "com.apple.avconferenced", faceTime = "com.apple.FaceTime"

private func appOf(_ pid: pid_t, _ bundle: String?) -> (id: String, name: String)? {
  if bundle == callsOfTheMac { return (faceTime, "FaceTime") }
  let whose = worksFor.map { $0(pid) }.flatMap { $0 > 0 ? $0 : nil } ?? pid
  if whose == getpid() || pid == getpid() { return nil }
  guard let path = NSRunningApplication(processIdentifier: whose)?.bundleURL?.path ?? NSRunningApplication(processIdentifier: pid)?.bundleURL?.path, let end = path.range(of: ".app") else { return nil }
  let its = URL(fileURLWithPath: String(path[..<end.upperBound]))
  guard let id = Bundle(url: its)?.bundleIdentifier else { return nil }
  let name = FileManager.default.displayName(atPath: its.path)
  return (id, name.hasSuffix(".app") ? String(name.dropLast(4)) : name)
}

private struct Program { let object: AudioObjectID; let app: (id: String, name: String); let hears: Bool, plays: Bool }
private func programs() -> [Program] {
  objects(theMac, kAudioHardwarePropertyProcessObjectList).compactMap { one in
    let hears = number(one, kAudioProcessPropertyIsRunningInput) == 1, plays = number(one, kAudioProcessPropertyIsRunningOutput) == 1
    guard hears || plays, let pid = number(one, kAudioProcessPropertyPID).map(pid_t.init(bitPattern:)), let app = appOf(pid, words(one, kAudioProcessPropertyBundleID)) else { return nil }
    return Program(object: one, app: app, hears: hears, plays: plays)
  }
}

/// Only the parts of it that play something. A browser's part for the camera makes the whole thing silent.
func playsIn(app: String) -> [AudioObjectID] { programs().filter { $0.plays && $0.app.id == app }.map(\.object).sorted() }

private func soundsNow() -> [SoundApp] {
  Dictionary(grouping: programs(), by: \.app.id).values.map { its in
    let microphones = Set(its.filter(\.hears).flatMap { objects($0.object, kAudioProcessPropertyDevices, kAudioObjectPropertyScopeInput) }).sorted().compactMap(deviceOf)
    return SoundApp(id: its[0].app.id, name: its[0].app.name, hears: its.contains(where: \.hears), plays: its.contains(where: \.plays), microphones: microphones)
  }.sorted { $0.id < $1.id }
}

/* ---- looking ---- */

final class Sounds: @unchecked Sendable {
  static let shared = Sounds()
  private static let every = DispatchTimeInterval.seconds(2), slack = DispatchTimeInterval.milliseconds(500)
  private let queue = DispatchQueue(label: "kakite.sounds", qos: .utility)
  private var timer: DispatchSourceTimer?, last: [SoundApp]?

  func watch(_ isOn: Bool) {
    queue.sync {
      timer?.cancel()
      timer = nil
      last = nil
      guard isOn else { return }
      let beat = DispatchSource.makeTimerSource(queue: queue)
      beat.schedule(deadline: .now(), repeating: Self.every, leeway: Self.slack)
      beat.setEventHandler { [weak self] in self?.look() }
      timer = beat
      beat.resume()
    }
  }
  private func look() {
    let now = soundsNow()
    if now == last { return }
    last = now
    tell(.sounds(apps: now))
  }
}

/* ---- where its windows are ---- */

/// Smaller ones are a call's own little toolbars.
private let leastOfAWindow = 200.0
/// Where the windows of an app are on the screen, from the top left, the biggest one first. The Mac tells that without asking anybody: where, and never what's in them.
func windowsOf(app: String) -> [[Double]] {
  let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[CFString: Any]] ?? []
  return all.compactMap { one -> CGRect? in
    guard one[kCGWindowLayer] as? Int == 0, let pid = one[kCGWindowOwnerPID] as? pid_t, NSRunningApplication(processIdentifier: pid)?.bundleIdentifier == app,
      let bounds = one[kCGWindowBounds] as? NSDictionary, let its = CGRect(dictionaryRepresentation: bounds), its.width > leastOfAWindow, its.height > leastOfAWindow else { return nil }
    return its
  }.sorted { $0.width * $0.height > $1.width * $1.height }.map { [$0.minX, $0.minY, $0.width, $0.height] }
}
