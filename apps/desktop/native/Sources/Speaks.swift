// The voice that a call hears. It goes into Kakite's own microphone, and not out of the speaker.
import AVFoundation

/// `sound`: Sign-Speak's voice, already made. `rate`: how fast, out of how it was made.
struct ToSay: Decodable { let id: String; let sound: Data; let rate: Float }

@MainActor
final class Speaks: NSObject, AVAudioPlayerDelegate {
  static let shared = Speaks()
  static let voice = "dev.blockchainoracle.signing.voice"
  private var player: AVAudioPlayer?, now: String?

  func say(_ wanted: ToSay) {
    stop()
    now = wanted.id
    guard deviceNamed(Self.voice) != nil, let its = try? AVAudioPlayer(data: wanted.sound) else { return end(.cannot) }
    its.currentDevice = Self.voice
    its.delegate = self
    its.enableRate = true
    its.rate = wanted.rate
    guard its.play() else { return end(.cannot) }
    player = its
    tell(.voice(id: wanted.id, is: .begins, seconds: its.duration / Double(wanted.rate)))
  }
  private func end(_ is_: VoiceIs) {
    guard let id = now else { return }
    now = nil
    player = nil
    tell(.voice(id: id, is: is_, seconds: 0))
  }
  func stop() { player?.stop(); end(.stopped) }

  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully isWhole: Bool) { onceOver(ObjectIdentifier(player), isWhole ? .said : .cannot) }
  nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: (any Error)?) { onceOver(ObjectIdentifier(player), .cannot) }
  private nonisolated func onceOver(_ which: ObjectIdentifier, _ is_: VoiceIs) { DispatchQueue.main.async { MainActor.assumeIsolated { if let its = self.player, ObjectIdentifier(its) == which { self.end(is_) } } } }
}
enum VoiceIs: String, Encodable { case begins, said, stopped, cannot }
