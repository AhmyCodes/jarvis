import AppKit
import CoreImage

// Launched by the local setup command with a private pipe for the response.
guard CommandLine.arguments.count >= 2, isatty(STDOUT_FILENO) == 0 else { exit(1) }
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let menu = NSMenu()
let edit = NSMenuItem()
menu.addItem(edit)
let actions = NSMenu(title: "Edit")
actions.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
actions.addItem(
  withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
edit.submenu = actions
app.mainMenu = menu
let alert = NSAlert()
let secret = NSSecureTextField(frame: NSRect(x: 0, y: 0, width: 390, height: 26))
let mode = CommandLine.arguments[1]
if mode == "pair" || mode == "retry" {
  guard let code = readLine(), CommandLine.arguments.count == 3 else { exit(1) }
  let username = CommandLine.arguments[2]
  alert.messageText = mode == "pair" ? "Pair your iPhone with Jarvis" : "No match yet · Try again"
  alert.informativeText =
    "Scan with iPhone Camera, check @" + username
    + " in Telegram and tap Start. Or send this exact line in the bot’s private chat:\n\n/pair "
    + code
    + "\n\nClick Verify after sending. Keep this code private. The paired chat can access your tasks and memory."
  if let filter = CIFilter(name: "CIQRCodeGenerator") {
    filter.setValue(Data("https://t.me/\(username)?start=\(code)".utf8), forKey: "inputMessage")
    if let qr = filter.outputImage {
      let image = qr.transformed(by: CGAffineTransform(scaleX: 6, y: 6))
      if let cg = CIContext().createCGImage(image, from: image.extent) {
        let view = NSImageView(
          frame: CGRect(
            x: 0, y: 0, width: image.extent.width + 48, height: image.extent.height + 48))
        view.wantsLayer = true
        view.layer?.backgroundColor = NSColor.white.cgColor
        view.imageScaling = .scaleNone
        view.image = NSImage(cgImage: cg, size: image.extent.size)
        alert.accessoryView = view
      }
    }
  }
  alert.addButton(withTitle: "Verify")
} else {
  alert.messageText = "Jarvis · Telegram bot token"
  alert.informativeText =
    "Enter the credential here, never in chat. Jarvis saves it in your login Keychain after setup. The system clipboard may retain pasted text."
  alert.accessoryView = secret
  alert.window.initialFirstResponder = secret
  alert.addButton(withTitle: "Continue")
}
alert.addButton(withTitle: "Cancel")
app.activate(ignoringOtherApps: true)
while alert.runModal() == .alertFirstButtonReturn {
  if mode == "pair" || mode == "retry" { exit(0) }
  let value = secret.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
  if value.range(of: "^[1-9][0-9]{4,15}:[A-Za-z0-9_-]{25,100}$", options: .regularExpression) != nil
  {
    print(value)
    exit(0)
  }
  alert.informativeText =
    "Copy only the token from BotFather, including the digits, colon and remaining characters. Paste with ⌘V. No name or URL."
  secret.selectText(nil)
}
exit(1)
