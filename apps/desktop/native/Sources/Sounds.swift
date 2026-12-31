// Which apps use a microphone and which ones play something, right now. The Mac tells that without asking anybody, and nothing is heard here.
import AppKit
import CoreAudio

/// One app, with everything it runs. Hearing and playing at the same time is a call, in whatever app it is.
struct SoundApp: Encodable, Equatable {
  let id: String, name: String
  /// Where it lies, for its picture.
  let path: String
  let hears: Bool, plays: Bool
  /// It keeps the Mac awake for a call, also while they're muted in it.
  let isConnected: Bool
  /// The microphones it uses at this moment.
  let microphones: [Device]
  /// It says of itself that it's for music, or a game.
  let isMusicOrGame: Bool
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

private let musicAndGames = ["public.app-category.music", "games"]
/// Some programs play something and never say that they're an app.
private func placeOf(_ pid: pid_t) -> String? {
  var its = [UInt8](repeating: 0, count: 4_096)
  let long = Int(proc_pidpath(pid, &its, UInt32(its.count)))
  return long > 0 ? String(decoding: its.prefix(long), as: UTF8.self) : nil
}
private typealias App = (id: String, name: String, path: String, isMusicOrGame: Bool)
private func appOf(_ pid: pid_t, _ bundle: String?) -> App? {
  if bundle == callsOfTheMac { return (faceTime, "FaceTime", "/System/Applications/FaceTime.app", false) }
  let whose = worksFor.map { $0(pid) }.flatMap { $0 > 0 ? $0 : nil } ?? pid
  if whose == getpid() || pid == getpid() { return nil }
  guard let path = NSRunningApplication(processIdentifier: whose)?.bundleURL?.path ?? NSRunningApplication(processIdentifier: pid)?.bundleURL?.path ?? placeOf(whose), let end = path.range(of: ".app") else { return nil }
  let its = URL(fileURLWithPath: String(path[..<end.upperBound]))
  guard let bundle = Bundle(url: its), let id = bundle.bundleIdentifier else { return nil }
  let name = FileManager.default.displayName(atPath: its.path), kind = bundle.object(forInfoDictionaryKey: "LSApplicationCategoryType") as? String ?? ""
  return (id, name.hasSuffix(".app") ? String(name.dropLast(4)) : name, its.path, musicAndGames.contains { kind.hasSuffix($0) })
}

private struct Program { let object: AudioObjectID; let app: App; let hears: Bool, plays: Bool }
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
  let calls = connected { appOf($0, nil)?.id }
  return Dictionary(grouping: programs(), by: \.app.id).values.map { its in
    let microphones = Set(its.filter(\.hears).flatMap { objects($0.object, kAudioProcessPropertyDevices, kAudioObjectPropertyScopeInput) }).sorted().compactMap(deviceOf)
    return SoundApp(id: its[0].app.id, name: its[0].app.name, path: its[0].app.path, hears: its.contains(where: \.hears), plays: its.contains(where: \.plays), isConnected: calls.contains(its[0].app.id), microphones: microphones, isMusicOrGame: its[0].app.isMusicOrGame)
  }.sorted { $0.id < $1.id }
}

/* ---- looking ---- */

final class Sounds: @unchecked Sendable {
  static let shared = Sounds()
  private static let every = DispatchTimeInterval.seconds(2), slack = DispatchTimeInterval.milliseconds(500), settles = DispatchTimeInterval.milliseconds(30)
  private let queue = DispatchQueue(label: "kakite.sounds", qos: .utility)
  private var timer: DispatchSourceTimer?, last: [SoundApp]?, isComing = false
  /// The Mac tells it by itself, a tenth of a second after something began. A short voice message would be half over before the next look.
  private var watched = Set<AudioObjectID>()
  private lazy var news: AudioObjectPropertyListenerBlock = { [weak self] _, _ in self?.soon() }
  private static let changes = [kAudioProcessPropertyIsRunningOutput, kAudioProcessPropertyIsRunningInput]
  /// Without this its news waits for our main thread.
  private static let hasOwnThread: Void = { var none = 0, its = at(kAudioHardwarePropertyRunLoop); AudioObjectSetPropertyData(theMac, &its, 0, nil, UInt32(MemoryLayout<Int>.size), &none) }()

  func watch(_ isOn: Bool) {
    queue.sync {
      timer?.cancel()
      timer = nil
      last = nil
      var list = at(kAudioHardwarePropertyProcessObjectList)
      AudioObjectRemovePropertyListenerBlock(theMac, &list, queue, news)
      for one in watched { listen(to: one, false) }
      watched = []
      guard isOn else { tell(.sounds(apps: [])); return }
      _ = Self.hasOwnThread
      AudioObjectAddPropertyListenerBlock(theMac, &list, queue, news)
      let beat = DispatchSource.makeTimerSource(queue: queue)
      beat.schedule(deadline: .now(), repeating: Self.every, leeway: Self.slack)
      beat.setEventHandler { [weak self] in self?.look() }
      timer = beat
      beat.resume()
    }
  }
  private func listen(to one: AudioObjectID, _ isOn: Bool) {
    for what in Self.changes { var its = at(what); if isOn { AudioObjectAddPropertyListenerBlock(one, &its, queue, news) } else { AudioObjectRemovePropertyListenerBlock(one, &its, queue, news) } }
  }
  /// One change comes as several pieces of news.
  private func soon() {
    if isComing || timer == nil { return }
    isComing = true
    queue.asyncAfter(deadline: .now() + Self.settles) { [weak self] in self?.isComing = false; self?.look() }
  }
  private func look() {
    guard timer != nil else { return }
    let all = Set(objects(theMac, kAudioHardwarePropertyProcessObjectList))
    for one in all.subtracting(watched) { listen(to: one, true) }
    watched = all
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
