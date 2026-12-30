// The voice that a call hears. It goes into Kakite's own microphone, and not out of the speaker.
import AVFoundation

/// `sound`: the chosen voice, already made. Without it, or in another language, the Mac says it itself.
struct ToSay: Decodable { let id: String; let words: String; let language: String; let sound: Data? }

@MainActor
final class Speaks: NSObject, AVAudioPlayerDelegate, AVSpeechSynthesizerDelegate {
  static let shared = Speaks()
  static let voice = "dev.blockchainoracle.signing.voice"
  private var player: AVAudioPlayer?, now: String?, maker: AVSpeechSynthesizer?, made = Data(), kind: AVAudioFormat?

  func say(_ wanted: ToSay) {
    stop()
    now = wanted.id
    guard deviceNamed(Self.voice) != nil else { return end(.cannot) }
    if let sound = wanted.sound { return play(sound) }
    guard let voice = Self.voice(for: wanted.language) else { return end(.cannot) }
    let one = AVSpeechUtterance(string: wanted.words), its = AVSpeechSynthesizer(), id = wanted.id
    one.voice = voice
    maker = its
    made = Data()
    kind = nil
    // It's made whole first. That takes a moment, much less than saying it.
    its.write(one) { sound in
      nonisolated(unsafe) let sound = sound
      DispatchQueue.main.async { MainActor.assumeIsolated { Speaks.shared.take(sound, id) } }
    }
  }
  /// Every piece of it, and an empty one at the end.
  private func take(_ sound: AVAudioBuffer, _ id: String) {
    guard now == id, player == nil, let sound = sound as? AVAudioPCMBuffer else { return }
    if sound.frameLength > 0 {
      kind = sound.format
      let its = sound.audioBufferList.pointee.mBuffers
      if let from = its.mData { made.append(from.assumingMemoryBound(to: UInt8.self), count: Int(its.mDataByteSize)) }
      return
    }
    guard let kind, !made.isEmpty else { return end(.cannot) }
    play(asFile(made, kind))
  }
  private func play(_ sound: Data) {
    guard let its = try? AVAudioPlayer(data: sound) else { return end(.cannot) }
    its.currentDevice = Self.voice
    its.delegate = self
    guard its.play() else { return end(.cannot) }
    player = its
    tell(.voice(id: now ?? "", is: .begins, seconds: its.duration))
  }
  private func end(_ is_: VoiceIs) {
    guard let id = now else { return }
    now = nil
    player = nil
    maker = nil
    tell(.voice(id: id, is: is_, seconds: 0))
  }
  func stop() { player?.stop(); maker?.stopSpeaking(at: .immediate); end(.stopped) }

  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully isWhole: Bool) { onceOver(ObjectIdentifier(player), isWhole ? .said : .cannot) }
  nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: (any Error)?) { onceOver(ObjectIdentifier(player), .cannot) }
  private nonisolated func onceOver(_ which: ObjectIdentifier, _ is_: VoiceIs) { DispatchQueue.main.async { MainActor.assumeIsolated { if let its = self.player, ObjectIdentifier(its) == which { self.end(is_) } } } }

  /// The best one that's on this Mac already.
  nonisolated static func voice(for language: String) -> AVSpeechSynthesisVoice? {
    let base = Locale(identifier: language).language.languageCode?.identifier, usual = AVSpeechSynthesisVoice(language: language)?.identifier
    let all = AVSpeechSynthesisVoice.speechVoices().filter { Locale(identifier: $0.language).language.languageCode?.identifier == base && !$0.voiceTraits.contains(.isNoveltyVoice) }
    return all.max { a, b in (a.quality.rawValue, a.identifier == usual ? 1 : 0, a.language == language ? 1 : 0) < (b.quality.rawValue, b.identifier == usual ? 1 : 0, b.language == language ? 1 : 0) }
  }
}
enum VoiceIs: String, Encodable { case begins, said, stopped, cannot }

/// The sound with the few lines before it that say what it is, so whatever plays a file can play it.
private func asFile(_ sound: Data, _ kind: AVAudioFormat) -> Data {
  let its = kind.streamDescription.pointee, isFloat = its.mFormatFlags & kAudioFormatFlagIsFloat != 0
  let bits = Int(its.mBitsPerChannel), rate = Int(its.mSampleRate), bytes = bits / 8
  var all = Data()
  func add(_ words: String) { all.append(contentsOf: words.utf8) }
  func small(_ value: Int) { withUnsafeBytes(of: UInt16(value).littleEndian) { all.append(contentsOf: $0) } }
  func big(_ value: Int) { withUnsafeBytes(of: UInt32(value).littleEndian) { all.append(contentsOf: $0) } }
  add("RIFF"); big(36 + sound.count); add("WAVEfmt "); big(16)
  small(isFloat ? 3 : 1); small(1); big(rate); big(rate * bytes); small(bytes); small(bits)
  add("data"); big(sound.count)
  return all + sound
}
