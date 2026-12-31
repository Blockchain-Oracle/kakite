// A window of our own with Apple's web view in it, the one Safari and Mail have. It shows one page: the first thing it's given.
import AppKit
import WebKit

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let window = NSWindow(contentRect: NSRect(x: 200, y: 200, width: 720, height: 420), styleMask: [.titled, .closable], backing: .buffered, defer: false)
let web = WKWebView(frame: window.contentLayoutRect)
window.title = "Boxes"
window.contentView = web
web.load(URLRequest(url: URL(string: CommandLine.arguments[1])!))
window.makeKeyAndOrderFront(nil)
window.makeFirstResponder(web)
app.activate()
app.run()
