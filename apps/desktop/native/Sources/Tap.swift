// What one app plays, on its way to the speaker. It's heard, and nothing of it is kept. The Mac asks them once if Kakite may.
import AVFoundation
import CoreAudio
import Synchronization

/// Whether the Mac lets us. There's no open way to ask that, and without it there's only silence and no error, so nobody would know why.
enum MayHear: String, Encodable { case yes, no, unasked, unknown }
private nonisolated(unsafe) let permissions = dlopen("/System/Library/PrivateFrameworks/TCC.framework/Versions/A/TCC", RTLD_NOW)
func mayHear() -> MayHear {
  typealias Looks = @convention(c) (CFString, CFDictionary?) -> Int
  guard let permissions, let found = dlsym(permissions, "TCCAccessPreflight") else { return .unknown }
  switch unsafeBitCast(found, to: Looks.self)("kTCCServiceAudioCapture" as CFString, nil) { case 0: return .yes; case 1: return .no; default: return .unasked }
}

/// What arrives is only put down here, because whoever brings it can't wait for anybody. It's picked up a moment later.
@available(macOS 15, *)
private final class Between: @unchecked Sendable {
  /// About three seconds.
  private let room = UnsafeMutableBufferPointer<Float>.allocate(capacity: 1 << 17), written = Atomic<Int>(0), format: AVAudioFormat
  private var read = 0

  init(_ format: AVAudioFormat) { self.format = format; room.initialize(repeating: 0) }
  deinit { room.deallocate() }

  func put(_ input: UnsafePointer<AudioBufferList>) {
    // A headset brings its own microphone along. What the app plays is always the last one.
    guard let its = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input)).last, let from = its.mData?.assumingMemoryBound(to: Float.self) else { return }
    let step = max(1, Int(its.mNumberChannels)), count = Int(its.mDataByteSize) / MemoryLayout<Float>.size / step, at = written.load(ordering: .relaxed)
    for i in 0..<count { room[(at + i) & (room.count - 1)] = from[i * step] }
    written.store(at + count, ordering: .releasing)
  }
  /// Everything since the last time.
  func take() -> AVAudioPCMBuffer? {
    let now = written.load(ordering: .acquiring)
    // It was held up for longer than there's room. What's left is still in order.
    read = max(read, now - room.count / 2)
    guard now > read, let made = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(now - read)), let into = made.floatChannelData?[0] else { return nil }
    for i in read..<now { into[i - read] = room[i & (room.count - 1)] }
    made.frameLength = AVAudioFrameCount(now - read)
    read = now
    return made
  }
}

@available(macOS 15, *)
final class Tap: @unchecked Sendable {
  /// Everything about it happens in here, one thing after the other. Only the sound itself is put down by the Mac.
  private let queue = DispatchQueue(label: "kakite.tap", qos: .userInitiated)
  private let app: String, gives: @Sendable (AVAudioPCMBuffer) -> Void, lost: @Sendable () -> Void
  private var tap = AudioObjectID(kAudioObjectUnknown), device = AudioObjectID(kAudioObjectUnknown), reader: AudioDeviceIOProcID?, heard: [AudioObjectID] = [], speaker: String?
  private var beat: DispatchSourceTimer?, sound: Between?, tries = 0, beats = 0, aliveAt = Date.distantPast

  private static let brings = DispatchTimeInterval.milliseconds(50), looksEach = 20
  /// It starts and brings nothing, or stops bringing anything. Then it's made again, this often, and after that it's told.
  private static let silentFor = 3.0, mostTries = 3

  init(app: String, gives: @escaping @Sendable (AVAudioPCMBuffer) -> Void, lost: @escaping @Sendable () -> Void) { self.app = app; self.gives = gives; self.lost = lost }

  func start() {
    queue.async { [self] in
      make()
      let its = DispatchSource.makeTimerSource(queue: queue)
      its.schedule(deadline: .now() + Self.brings, repeating: Self.brings)
      its.setEventHandler { [weak self] in self?.goOn() }
      beat = its
      its.resume()
    }
  }
  func stop() { queue.sync { beat?.cancel(); beat = nil; drop() } }

  private func goOn() {
    // Only sound that has come says that it works. That it was made says nothing.
    if let its = sound?.take() { aliveAt = Date(); tries = 0; gives(its) }
    beats += 1
    if beats % Self.looksEach == 0 { look() }
  }
  /// The app started another program for its sound, they put on their headphones, or it went quiet by itself.
  private func look() {
    let now = playsIn(app: app)
    // Between two sentences some apps let go of the speaker. There's nothing to hear then, and nothing wrong either.
    guard !now.isEmpty else { aliveAt = Date(); return }
    if now != heard || speaker != speakerNow() { tries = 0; drop(); return make() }
    if Date().timeIntervalSince(aliveAt) < Self.silentFor { return }
    drop()
    tries += 1
    if tries > Self.mostTries { beat?.cancel(); beat = nil; return lost() }
    make()
  }
  private func speakerNow() -> String? { number(theMac, kAudioHardwarePropertyDefaultOutputDevice).flatMap { words($0, kAudioDevicePropertyDeviceUID) } }

  private func make() {
    heard = playsIn(app: app)
    speaker = speakerNow()
    aliveAt = Date()
    guard !heard.isEmpty, let speaker else { return }
    let what = CATapDescription(monoMixdownOfProcesses: heard)
    what.isPrivate = true
    // They go on hearing it, if they hear.
    what.muteBehavior = .unmuted
    guard AudioHardwareCreateProcessTap(what, &tap) == noErr else { return drop() }
    let made: [String: Any] = [
      kAudioAggregateDeviceNameKey: "Kakite hears", kAudioAggregateDeviceUIDKey: UUID().uuidString, kAudioAggregateDeviceMainSubDeviceKey: speaker,
      kAudioAggregateDeviceIsPrivateKey: true, kAudioAggregateDeviceIsStackedKey: false, kAudioAggregateDeviceTapAutoStartKey: true,
      kAudioAggregateDeviceSubDeviceListKey: [[kAudioSubDeviceUIDKey: speaker]],
      kAudioAggregateDeviceTapListKey: [[kAudioSubTapUIDKey: what.uuid.uuidString, kAudioSubTapDriftCompensationKey: true]],
    ]
    var kind = AudioStreamBasicDescription(), size = UInt32(MemoryLayout<AudioStreamBasicDescription>.size), its = at(kAudioTapPropertyFormat)
    guard AudioObjectGetPropertyData(tap, &its, 0, nil, &size, &kind) == noErr, let from = AVAudioFormat(streamDescription: &kind), from.commonFormat == .pcmFormatFloat32,
      let one = AVAudioFormat(standardFormatWithSampleRate: from.sampleRate, channels: 1), AudioHardwareCreateAggregateDevice(made as CFDictionary, &device) == noErr else { return drop() }
    let between = Between(one)
    guard AudioDeviceCreateIOProcIDWithBlock(&reader, device, nil, { _, input, _, _, _ in between.put(input) }) == noErr, AudioDeviceStart(device, reader) == noErr else { return drop() }
    sound = between
  }
  private func drop() {
    if device != kAudioObjectUnknown {
      if let reader { AudioDeviceStop(device, reader); AudioDeviceDestroyIOProcID(device, reader) }
      AudioHardwareDestroyAggregateDevice(device)
    }
    if tap != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(tap) }
    reader = nil
    sound = nil
    device = AudioObjectID(kAudioObjectUnknown)
    tap = AudioObjectID(kAudioObjectUnknown)
  }
  deinit { drop() }
}
