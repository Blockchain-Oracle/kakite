// Kakite's own microphone: whether it's in this Mac, and whether calls use it. Putting it in is done by a small program of ours, because the Mac asks for the password there.
import AppKit
import CoreAudio

/// `version`: of the one that's in the Mac. `isThere`: the Mac's sound service has it, so apps can pick it.
struct OurMicrophone: Encodable { let version: Int?; let isThere: Bool; let isUsual: Bool; /** The one that is, when it isn't ours. */ let usual: Device?; /** Every other one that's here now. */ let others: [Device] }

let microphoneID = "dev.blockchainoracle.signing.microphone"
private let place = "/Library/Audio/Plug-Ins/HAL/Kakite Microphone.driver/Contents/Info.plist"

func ourMicrophone() -> OurMicrophone {
  let version = (NSDictionary(contentsOfFile: place)?["CFBundleVersion"] as? String).flatMap(Int.init), usual = usualMicrophone()
  return OurMicrophone(version: version, isThere: deviceNamed(microphoneID) != nil, isUsual: usual?.id == microphoneID, usual: usual?.id == microphoneID ? nil : usual, others: otherMicrophones())
}
private func otherMicrophones() -> [Device] {
  objects(theMac, kAudioHardwarePropertyDevices).filter { !objects($0, kAudioDevicePropertyStreams, kAudioObjectPropertyScopeInput).isEmpty }.compactMap(deviceOf).filter { $0.id != microphoneID }
}
private func usualMicrophone() -> Device? { number(theMac, kAudioHardwarePropertyDefaultInputDevice).flatMap(deviceOf) }

/// The one that apps use when nobody picked another. It's the same switch as in the Mac's own settings, and needs no permission.
func makeUsual(_ id: String) -> Bool {
  guard var device = deviceNamed(id) else { return false }
  var its = at(kAudioHardwarePropertyDefaultInputDevice)
  return AudioObjectSetPropertyData(theMac, &its, 0, nil, UInt32(MemoryLayout<AudioObjectID>.size), &device) == noErr && usualMicrophone()?.id == id
}
