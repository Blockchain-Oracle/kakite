// Which apps are using a microphone now, and which are playing something, so a call or a video can be offered captions the
// moment it starts. Only their names: nothing is heard here, and macOS asks no permission for it.
import AppKit
import CoreAudio

private let system = AudioObjectID(kAudioObjectSystemObject)

private func address(_ selector: AudioObjectPropertySelector) -> AudioObjectPropertyAddress {
  AudioObjectPropertyAddress(mSelector: selector, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
}

private func number<Value: BinaryInteger & BitwiseCopyable>(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector, _ first: Value) -> Value? {
  var where_ = address(selector)
  var value = first
  var size = UInt32(MemoryLayout<Value>.size)
  return AudioObjectGetPropertyData(object, &where_, 0, nil, &size, &value) == noErr ? value : nil
}

/// Every program that has anything to do with sound right now.
private func programs() -> [AudioObjectID] {
  var where_ = address(kAudioHardwarePropertyProcessObjectList)
  var size: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(system, &where_, 0, nil, &size) == noErr, size > 0 else { return [] }
  var all = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
  guard AudioObjectGetPropertyData(system, &where_, 0, nil, &size, &all) == noErr else { return [] }
  return Array(all.prefix(Int(size) / MemoryLayout<AudioObjectID>.size))
}

/// The app somebody would name. Browsers and many call apps leave the microphone to a helper inside themselves.
private func appOf(_ pid: pid_t) -> String? {
  guard let program = NSRunningApplication(processIdentifier: pid) else { return nil }
  guard let place = program.bundleURL?.path, let end = place.range(of: ".app/") else { return program.bundleIdentifier }
  return Bundle(path: String(place[..<end.lowerBound]) + ".app")?.bundleIdentifier ?? program.bundleIdentifier
}

/// macOS says when a program first touches sound, but not reliably when it starts to record. So it's looked up, which takes 4 ms.
final class Sounds: @unchecked Sendable {
  static let shared = Sounds()
  /// Everything below is only touched on this queue, so a sound system that hangs never holds up the app.
  private let queue = DispatchQueue(label: "sounds", qos: .utility)
  private var tell: Tell?
  private var timer: DispatchSourceTimer?
  private var recorded: [String] = []
  private var played: [String] = []

  func tell(_ tell: @escaping Tell) {
    queue.async { self.tell = tell }
  }

  func watch(_ isOn: Bool) {
    queue.async { [self] in
      timer?.cancel()
      timer = nil
      recorded = []
      played = []
      guard isOn else { return }
      let next = DispatchSource.makeTimerSource(queue: queue)
      next.schedule(deadline: .now(), repeating: .seconds(3), leeway: .seconds(1))
      next.setEventHandler { [weak self] in self?.look() }
      next.resume()
      timer = next
    }
  }

  private func look() {
    let all = programs()
    let recording = apps(all, kAudioProcessPropertyIsRunningInput)
    let playing = apps(all, kAudioProcessPropertyIsRunningOutput)
    if recording != recorded {
      recorded = recording
      say(.microphone(apps: recording), to: tell)
    }
    if playing != played {
      played = playing
      say(.playing(apps: playing), to: tell)
    }
  }

  private func apps(_ all: [AudioObjectID], _ isRunning: AudioObjectPropertySelector) -> [String] {
    Set(all.filter { number($0, isRunning, UInt32(0)) == 1 }
      .compactMap { number($0, kAudioProcessPropertyPID, pid_t(-1)) }
      .compactMap(appOf)).sorted()
  }
}
