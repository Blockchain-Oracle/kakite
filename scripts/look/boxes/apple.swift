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

// Command+V goes through the menu in every real app. Without one, nothing can be pasted here.
let edit = NSMenu(title: "Edit")
edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
let bar = NSMenu()
for menu in [NSMenu(title: "Boxes"), edit] {
  let item = NSMenuItem()
  item.submenu = menu
  bar.addItem(item)
}
app.mainMenu = bar

window.makeKeyAndOrderFront(nil)
window.makeFirstResponder(web)
app.activate()
app.run()
