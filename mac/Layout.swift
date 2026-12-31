import AppKit

@MainActor protocol Desktop: AnyObject {
  associatedtype Target
  var allowed: Bool { get }
  var focused: Bool { get }
  func open(_ name: String) async -> Target?
  func valid(_ target: Target, _ name: String) -> Bool
  func matches(_ target: Target, _ side: Int) -> Bool
  func positioned(_ target: Target, _ side: Int) -> Bool
  func fullScreen(_ target: Target) -> Bool?
  func place(_ target: Target, _ side: Int, resizeOnly: Bool) -> Bool
}

@MainActor final class Layout<D: Desktop> {
  let desktop: D
  let names: [String]
  var targets: [Int: D.Target] = [:]
  var verified = Set<Int>()
  var done = false
  var running = false
  var cancelled = false
  var message = ""
  init(_ desktop: D, _ names: [String]) {
    self.desktop = desktop
    self.names = names
  }
  var preview: String {
    "Open or reuse the focused windows on this display.\nLeft → \(names[0])     Right → \(names[1])\nRequires Accessibility. Already moved windows stay put if interrupted."
  }
  func safe() -> Bool {
    if cancelled || Task.isCancelled {
      message = "Cancelled."
      return false
    }
    if !desktop.allowed {
      message = "Allow Accessibility in Privacy & Security, then retry."
      return false
    }
    if !desktop.focused {
      message = "Focus or display changed. Return to Jarvis and retry."
      return false
    }
    for (i, target) in targets {
      if !desktop.valid(target, names[i]) {
        message = "Target changed for \(names[i]). Preview again."
        return false
      }
      if verified.contains(i) && !desktop.matches(target, i) {
        message = "Layout changed for \(names[i]). Preview again."
        return false
      }
    }
    return true
  }
  func run() async {
    guard !running, !done else { return }
    running = true
    message = ""
    defer { running = false }
    for i in names.indices {
      guard safe() else { return }
      if verified.contains(i) { continue }
      if targets[i] == nil {
        guard let target = await desktop.open(names[i]) else {
          message = "Could not open \(names[i]). Check installation and retry."
          return
        }
        targets[i] = target
      }
      guard safe(), let target = targets[i] else { return }
      for correction in [false, true] {
        guard safe() else { return }
        guard let full = desktop.fullScreen(target) else {
          message = "Cannot verify full-screen state. Check the window and retry."
          return
        }
        if full {
          message = "Exit full screen in \(names[i]) and retry."
          return
        }
        if desktop.matches(target, i) { break }
        // A corrective resize is safe only when the original move can be verified.
        if correction && !desktop.positioned(target, i) {
          message = "Could not verify the position of \(names[i]). Check the window and retry."
          return
        }
        guard safe() else { return }
        guard desktop.place(target, i, resizeOnly: correction) else {
          message = "Cannot move \(names[i]). Check window and Accessibility."
          return
        }
        // Wait only while a move is settling. No background polling.
        for delay in [80, 170, 250] {
          try? await Task.sleep(nanoseconds: UInt64(delay) * 1_000_000)
          guard safe(), desktop.fullScreen(target) == false else {
            if message.isEmpty { message = "Window state changed. Preview again." }
            return
          }
          if desktop.matches(target, i) { break }
        }
      }
      guard safe() else { return }
      guard desktop.matches(target, i) else {
        message = "\(names[i]) did not fit. Check minimum size or full screen."
        return
      }
      verified.insert(i)
    }
    done = true
    message = "Verified both windows."
  }
}

@MainActor final class MacDesktop: Desktop {
  final class Target {
    let app: NSRunningApplication
    var window: AXUIElement?
    init(_ app: NSRunningApplication) { self.app = app }
  }
  let panel: NSPanel
  let frame: CGRect
  let top: CGFloat
  init(_ panel: NSPanel, _ screen: NSScreen) {
    self.panel = panel
    frame = screen.visibleFrame
    top = NSScreen.screens.first!.frame.maxY
  }
  var allowed: Bool { AXIsProcessTrusted() }
  var focused: Bool {
    panel.isKeyWindow && NSApp.isActive && panel.screen?.visibleFrame == frame
      && NSScreen.screens.first?.frame.maxY == top
  }
  func open(_ name: String) async -> Target? {
    guard let path = apps[name] else { return nil }
    let config = NSWorkspace.OpenConfiguration()
    config.activates = false
    config.createsNewApplicationInstance = false
    guard
      let app = try? await NSWorkspace.shared.openApplication(
        at: URL(fileURLWithPath: path), configuration: config)
    else { return nil }
    let target = Target(app)
    for _ in 0..<15 {
      if !focused || !allowed || Task.isCancelled || current(target) != nil { break }
      try? await Task.sleep(nanoseconds: 100_000_000)
    }
    return target
  }
  func current(_ t: Target) -> AXUIElement? {
    let app = AXUIElementCreateApplication(t.app.processIdentifier)
    AXUIElementSetMessagingTimeout(app, 0.35)
    var value: CFTypeRef?
    guard
      AXUIElementCopyAttributeValue(app, kAXFocusedWindowAttribute as CFString, &value) == .success,
      let v = value, CFGetTypeID(v) == AXUIElementGetTypeID()
    else { return nil }
    return (v as! AXUIElement)
  }
  func valid(_ t: Target, _ name: String) -> Bool {
    guard !t.app.isTerminated, let path = apps[name],
      t.app.bundleURL?.resolvingSymlinksInPath().path
        == URL(fileURLWithPath: path).resolvingSymlinksInPath().path,
      let window = current(t)
    else { return false }
    if let old = t.window { return CFEqual(old, window) }
    t.window = window
    AXUIElementSetMessagingTimeout(window, 0.35)
    return true
  }
  func rect(_ side: Int) -> CGRect {
    CGRect(
      x: side == 0 ? frame.minX : frame.midX, y: top - frame.maxY,
      width: frame.width / 2, height: frame.height)
  }
  private func geometry(_ t: Target) -> CGRect? {
    guard let window = t.window else { return nil }
    func read(_ key: String) -> AXValue? {
      var value: CFTypeRef?
      guard AXUIElementCopyAttributeValue(window, key as CFString, &value) == .success,
        let v = value, CFGetTypeID(v) == AXValueGetTypeID()
      else { return nil }
      return (v as! AXValue)
    }
    var p = CGPoint.zero
    var s = CGSize.zero
    guard let pos = read(kAXPositionAttribute), let size = read(kAXSizeAttribute),
      AXValueGetValue(pos, .cgPoint, &p), AXValueGetValue(size, .cgSize, &s)
    else { return nil }
    return CGRect(origin: p, size: s)
  }
  private func aligned(_ actual: CGRect, _ expected: CGRect) -> Bool {
    abs(actual.minX - expected.minX) <= 2 && abs(actual.minY - expected.minY) <= 2
  }
  func positioned(_ t: Target, _ side: Int) -> Bool {
    guard let actual = geometry(t) else { return false }
    return aligned(actual, rect(side))
  }
  func matches(_ t: Target, _ side: Int) -> Bool {
    guard let actual = geometry(t) else { return false }
    let expected = rect(side)
    return aligned(actual, expected) && abs(actual.width - expected.width) <= 2
      && abs(actual.height - expected.height) <= 2
  }
  func fullScreen(_ t: Target) -> Bool? {
    guard let w = t.window else { return nil }
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(w, "AXFullScreen" as CFString, &value) == .success else { return nil }
    return value as? Bool
  }
  func place(_ t: Target, _ side: Int, resizeOnly: Bool) -> Bool {
    guard let w = t.window else { return false }
    var role: CFTypeRef?
    guard AXUIElementCopyAttributeValue(w, kAXSubroleAttribute as CFString, &role) == .success,
      role as? String == kAXStandardWindowSubrole
    else { return false }
    for key in [kAXSizeAttribute, kAXPositionAttribute] {
      var writable: DarwinBoolean = false
      guard AXUIElementIsAttributeSettable(w, key as CFString, &writable) == .success,
        writable.boolValue
      else { return false }
    }
    var size = rect(side).size
    var point = rect(side).origin
    func ready() -> Bool {
      guard focused, allowed, fullScreen(t) == false, !t.app.isTerminated, let now = current(t) else {
        return false
      }
      return CFEqual(w, now)
    }
    return (!resizeOnly || positioned(t, side)) && ready()
      && AXUIElementSetAttributeValue(
        w, kAXSizeAttribute as CFString, AXValueCreate(.cgSize, &size)!) == .success
      && (resizeOnly
        || (ready()
          && AXUIElementSetAttributeValue(
            w, kAXPositionAttribute as CFString, AXValueCreate(.cgPoint, &point)!) == .success))
  }
}
