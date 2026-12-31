import AppKit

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
if mode == "pair" {
  guard let code = readLine(), CommandLine.arguments.count == 3 else { exit(1) }
  alert.messageText = "Pair your iPhone with Jarvis"
  alert.informativeText =
    "In Telegram, send this exact message privately to @" + CommandLine.arguments[2]
    + " within five minutes. Then click Verify.\n\n/pair " + code
    + "\n\nOnly use a new, dedicated bot. Older messages will be skipped. The paired chat can access Jarvis tasks and memory."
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
  if mode == "pair" { exit(0) }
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
