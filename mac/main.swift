import AVFoundation
import AppKit
import Carbon
import Network
import Speech

if CommandLine.arguments.contains("--check") {
  precondition(
    plan("Teach focus to open Calendar and Notes.", [:]) == .teach("focus", ["calendar", "notes"]))
  precondition(plan("start focus", ["focus": ["notes"]]) == .open(["notes"]))
  precondition(plan("forget routine focus", [:]) == .forget("focus"))
  precondition(plan("Task call garage", [:]) == .local("Task call garage"))
  precondition(plan("left half", [:]) == .window("left half"))
  precondition(plan("start focus", ["focus": ["terminal"]]) == .invalid)
  for bad in [
    "open terminal", "open notes and /tmp/file", "open safari; run", "run command",
    "open notes\nopen mail", "send email", "open https://example.invalid",
  ] {
    precondition(plan(bad, [:]) == .invalid)
  }
  print("Mac action fixtures passed")
  Task { @MainActor in
    await workspaceTests()
    _ = NSApplication.shared
    let fixture = Companion()
    fixture.input.stringValue = "Left half"
    fixture.checking = true
    fixture.run()
    precondition(fixture.status.stringValue.contains("Stop dictation"))
    let id = fixture.generation
    fixture.toggle()
    precondition(!fixture.busy && fixture.generation != id)
    fixture.acceptWords("stale", prefix: "", id: id)
    precondition(fixture.input.stringValue.hasPrefix("Left"))
    fixture.clear()
    fixture.finishSpeech()
    precondition(fixture.status.stringValue.contains("No signal"))
    fixture.heard = true
    fixture.finishSpeech()
    precondition(fixture.status.stringValue.contains("No words"))
    fixture.acceptWords("Open", prefix: "", id: fixture.generation)
    fixture.acceptWords("Open Notes", prefix: "", id: fixture.generation)
    fixture.finishSpeech()
    precondition(fixture.input.stringValue == "Open Notes" && fixture.input.isEditable)
    fixture.heard = false
    fixture.transcribed = false
    fixture.finishSpeech()
    fixture.run()
    precondition(fixture.status.stringValue.contains("No new words"))
    fixture.clear()
    fixture.acceptWords(
      "Hey Jarvis, tile Notes and Safari and Mail.", prefix: "", id: fixture.generation)
    fixture.finishSpeech()
    precondition(fixture.status.stringValue.contains("Preview"))
    fixture.run()
    precondition(fixture.layout?.names.count == 3 && !fixture.apply.isHidden)
    fixture.input.stringValue = "Open Notes"
    fixture.runLayout()
    precondition(fixture.layout == nil && fixture.output.string.contains("changed"))
    fixture.clear()
    fixture.acceptWords("Send my email", prefix: "", id: fixture.generation)
    fixture.finishSpeech()
    fixture.run()
    precondition(fixture.status.stringValue.contains("No matching"))
    print("Synthetic dictation checks passed")
    exit(0)
  }
  RunLoop.main.run()
}

@MainActor
final class Companion: NSObject, NSApplicationDelegate, NSWindowDelegate, NSTextFieldDelegate {
  let panel = NSPanel(
    contentRect: NSRect(x: 0, y: 0, width: 550, height: 390), styleMask: [.titled, .closable],
    backing: .buffered, defer: false)
  let input = NSTextField()
  let output = NSTextView(frame: NSRect(x: 0, y: 0, width: 490, height: 160))
  let status = NSTextField(labelWithString: "Ready · English (US) · On-device")
  let mic = NSButton()
  let runButton = NSButton()
  var needsNewWords = false
  var commandID = 0
  func controlTextDidChange(_ obj: Notification) {
    needsNewWords = false
    commandID += 1
    discardLayout()
    explain()
  }
  func explain() {
    let hint: String
    switch plan(input.stringValue, routines) {
    case .workspace(_, let names): hint = "Preview only · " + names.joined(separator: " → ")
    case .focus(let name): hint = "Switch to a running app · " + name
    case .open(let names): hint = "Open · " + names.joined(separator: ", ")
    case .window(let position): hint = "Move previous window · " + position
    case .local(let q):
      let key = q.lowercased()
      if key.hasPrefix("remember ") {
        hint = "Save a local memory"
      } else if ["new task ", "add task ", "task "].contains(where: { key.hasPrefix($0) }) {
        hint = "Save a manual task · no reminder"
      } else {
        hint = "Read local data"
      }
    case .teach: hint = "Save or replace a local routine"
    case .forget: hint = "Remove a saved routine"
    case .invalid: hint = "No matching command. Edit or use Copy text."
    default: hint = "Show local information"
    }
    status.stringValue = hint
  }
  let apply = NSButton()
  var layout: Layout<MacDesktop>?
  var job: Task<Void, Never>?
  var checking = false
  var heard = false
  var transcribed = false
  var busy: Bool { checking || capture != nil || recognition != nil }
  var item: NSStatusItem!
  var previous: NSRunningApplication?
  var capture: AVAudioEngine?
  var request: SFSpeechAudioBufferRecognitionRequest?
  var recognition: SFSpeechRecognitionTask?
  let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
  var generation = 0
  var connection: NWConnection?
  var routines: [String: [String]] {
    get { UserDefaults.standard.dictionary(forKey: "routines") as? [String: [String]] ?? [:] }
    set { UserDefaults.standard.set(newValue, forKey: "routines") }
  }
  func applicationDidFinishLaunching(_ note: Notification) {
    item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    item.button?.title = "◈ Jarvis"
    item.button?.target = self
    item.button?.action = #selector(showPanel)
    panel.title = "Jarvis  ·  ⌃⌥J  Open     ⌃⌥D  Dictate"
    panel.isReleasedWhenClosed = false
    panel.delegate = self
    panel.level = .floating
    panel.collectionBehavior = [.moveToActiveSpace, .fullScreenAuxiliary]
    panel.center()
    func add(_ view: NSView, _ x: Int, _ y: Int, _ w: Int, _ h: Int) {
      view.frame = NSRect(x: x, y: y, width: w, height: h)
      panel.contentView?.addSubview(view)
    }
    let title = NSTextField(labelWithString: "Jarvis  ·  V0.9")
    title.font = .systemFont(ofSize: 21, weight: .semibold)
    add(title, 20, 342, 128, 32)
    add(
      NSButton(title: "Diagnostics", target: self, action: #selector(diagnostics)), 145, 342, 110,
      32)
    add(
      NSButton(title: "Quit Jarvis panel", target: self, action: #selector(quit)), 390, 342, 140, 32
    )
    apply.title = "Run layout"
    apply.target = self
    apply.action = #selector(runLayout)
    apply.bezelStyle = .rounded
    apply.isHidden = true
    add(apply, 255, 342, 132, 32)
    input.delegate = self
    input.placeholderString = "Dictate or type here. Review before running."
    input.font = .systemFont(ofSize: 16)
    input.isEditable = true
    input.cell?.wraps = true
    add(input, 20, 260, 510, 74)
    mic.title = "Dictate"
    mic.target = self
    mic.action = #selector(toggle)
    mic.bezelStyle = .rounded
    add(mic, 15, 217, 100, 34)
    add(NSButton(title: "Copy text", target: self, action: #selector(copyText)), 115, 217, 108, 34)
    add(NSButton(title: "Clear", target: self, action: #selector(clear)), 225, 217, 75, 34)
    add(NSButton(title: "Help", target: self, action: #selector(help)), 302, 217, 76, 34)
    runButton.title = "Run command"
    runButton.target = self
    runButton.action = #selector(run)
    runButton.bezelStyle = .rounded
    add(runButton, 390, 217, 145, 34)
    status.lineBreakMode = .byTruncatingTail
    add(status, 20, 187, 510, 23)
    let scroll = NSScrollView()
    scroll.hasVerticalScroller = true
    output.isEditable = false
    output.font = .systemFont(ofSize: 14)
    output.textContainerInset = NSSize(width: 8, height: 8)
    output.isVerticallyResizable = true
    output.autoresizingMask = [.width]
    add(scroll, 20, 18, 510, 160)
    output.isHorizontallyResizable = false
    output.textContainer?.widthTracksTextView = true
    output.textContainer?.containerSize = NSSize(
      width: 480, height: CGFloat.greatestFiniteMagnitude)
    scroll.documentView = output
    help()
    var kind = EventTypeSpec(
      eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(
      GetApplicationEventTarget(),
      { _, event, _ in
        var id = EventHotKeyID()
        guard let event = event,
          GetEventParameter(
            event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil,
            MemoryLayout<EventHotKeyID>.size, nil, &id) == noErr
        else { return OSStatus(eventNotHandledErr) }
        let app = NSApp.delegate as! Companion
        app.showPanel()
        if id.id == 2 { app.toggle() }
        return noErr
      }, 1, &kind, nil, nil)
    for (i, key) in [kVK_ANSI_J, kVK_ANSI_D].enumerated() {
      var ref: EventHotKeyRef?
      if RegisterEventHotKey(
        UInt32(key), UInt32(controlKey | optionKey),
        EventHotKeyID(signature: 0x4A41_5256, id: UInt32(i + 1)), GetApplicationEventTarget(), 0,
        &ref) != noErr
      {
        status.stringValue = "Shortcut unavailable. Use the Jarvis menu bar button."
      }
    }
    if CommandLine.arguments.contains("--smoke") {
      guard !status.stringValue.hasPrefix("Shortcut unavailable") else {
        print("Shortcut unavailable")
        exit(3)
      }
      print("Both shortcuts registered")
      diagnostics()
      print(output.string)
      send("status")
      DispatchQueue.main.asyncAfter(deadline: .now() + 7) {
        guard self.output.string == "Online" else {
          print("Bridge unavailable")
          exit(1)
        }
        print("Bridge online")
        self.acceptWords("Hey Jarvis, open Calculator.", prefix: "", id: self.generation)
        self.finishSpeech()
        self.runButton.performClick(nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
          guard self.output.string.contains("Opened Calculator") else { exit(2) }
          print("Calculator opened")
          exit(0)
        }
      }
    } else {
      showPanel()
    }
  }
  @objc func showPanel() {
    if let front = NSWorkspace.shared.frontmostApplication,
      front.processIdentifier != ProcessInfo.processInfo.processIdentifier
    {
      previous = front
    }
    NSApp.activate(ignoringOtherApps: true)
    panel.makeKeyAndOrderFront(nil)
    if !busy && job == nil { panel.makeFirstResponder(input) }
  }
  @objc func quit() {
    discardLayout()
    stop()
    NSApp.terminate(nil)
  }
  func windowWillClose(_ n: Notification) {
    discardLayout()
    stop()
    connection?.cancel()
    connection = nil
  }
  @objc func clear() {
    discardLayout()
    connection?.cancel()
    connection = nil
    stop()
    commandID += 1
    needsNewWords = false
    lastCommand = ""
    input.stringValue = ""
    output.string = ""
    status.stringValue = "Ready"
  }
  @objc func copyText() {
    guard !busy, job == nil, !input.stringValue.isEmpty else { return }
    NSPasteboard.general.prepareForNewContents(with: .currentHostOnly)
    NSPasteboard.general.setString(input.stringValue, forType: .string)
    input.stringValue = ""
    needsNewWords = false
    panel.close()
    previous?.activate(options: [])
  }
  func discardLayout() {
    layout?.cancelled = true
    job?.cancel()
    job = nil
    layout = nil
    apply.isHidden = true
    if !busy { input.isEditable = true }
  }
  @objc func runLayout() {
    guard !busy, job == nil, let session = layout,
      case .workspace(let name, let names) = plan(input.stringValue, routines),
      names == session.names, name == previewName
    else {
      discardLayout()
      output.string = "Request changed. Preview again."
      return
    }
    if !session.desktop.allowed {
      _ = AXIsProcessTrustedWithOptions(["AXTrustedCheckOptionPrompt": true] as CFDictionary)
      status.stringValue = "Allow Accessibility for Jarvis Companion, then retry."
      return
    }
    apply.isHidden = true
    input.isEditable = false
    status.stringValue = "Arranging windows… Clear to stop."
    job = Task { @MainActor in
      await session.run()
      guard self.layout === session else { return }
      self.job = nil
      self.input.isEditable = true
      self.status.stringValue = session.done ? "Workspace ready" : "Stopped · Review before retry"
      self.output.string =
        session.preview + "\n"
        + session.names.indices.map {
          (session.verified.contains($0) ? "✓ " : "○ ") + session.names[$0]
        }.joined(separator: "    ") + "\n" + session.message
      self.apply.title = "Retry layout"
      self.apply.isHidden = session.done || session.expired
    }
  }
  var lastCommand = ""
  var previewName = ""
  @objc func diagnostics() {
    guard job == nil, !busy else { return }
    discardLayout()
    commandID += 1
    let audio = AVCaptureDevice.authorizationStatus(for: .audio)
    let speech = SFSpeechRecognizer.authorizationStatus()
    let micState =
      audio == .authorized ? "allowed" : audio == .notDetermined ? "not requested" : "blocked"
    let speechState =
      speech == .authorized ? "allowed" : speech == .notDetermined ? "not requested" : "blocked"
    let local = recognizer?.supportsOnDeviceRecognition == true && recognizer?.isAvailable == true
    status.stringValue = "Local checks · no permission changes"
    output.string = """
      Microphone · \(micState)     Speech Recognition · \(speechState)
      On-device English · \(local ? "available" : "unavailable")
      Accessibility · \(AXIsProcessTrusted() ? "allowed" : "needed for window placement")
      Dictate requests microphone and speech access. For window control, check System Settings → Privacy & Security → Accessibility.
      Run Status to check the Jarvis service. Telegram voice uses a separate decoder.
      """
  }
  @objc func help() {
    guard job == nil else { return }
    discardLayout()
    output.string = """
      Stop dictation → review the hint → Run command or Copy text
      Daily summary   •   What’s on my plate?   •   Task call the garage
      Remember I prefer afternoon appointments
      Open Calendar and Notes   •   Left half   •   Right half   •   Maximize
      Tile Notes, Safari and Mail   •   Teach focus to open Calendar and Notes
      Workspace focus → Preview, then Run layout   •   Start focus
        Routines   •   Forget routine focus
      Copy text returns to your app. Press ⌘V to paste.
      List apps   •   Switch to Safari   •   Top right   •   Center window   •   Bottom left
      """
  }
  @objc func run() {
    guard job == nil else { return }
    discardLayout()
    guard !busy else {
      status.stringValue = "Stop dictation before running."
      return
    }
    guard !needsNewWords else {
      status.stringValue = "No new words. Edit, dictate again or clear before running."
      return
    }
    guard connection == nil else {
      status.stringValue = "Waiting for Jarvis. Clear to dismiss."
      return
    }
    commandID += 1
    let requestID = commandID
    let command = plan(input.stringValue, routines)
    connection?.cancel()
    connection = nil
    status.stringValue = "Local command"
    if command != .invalid {
      lastCommand = input.stringValue
      input.selectText(nil)
    }
    switch command {
    case .workspace(let name, let names):
      guard let screen = panel.screen,
        names.allSatisfy({ FileManager.default.fileExists(atPath: apps[$0]!) })
      else {
        output.string = "Missing display or app. Nothing opened."
        return
      }
      let session = Layout(MacDesktop(panel, screen, count: names.count), names)
      layout = session
      previewName = name
      status.stringValue = "Preview · " + name + " · Choose Run layout to proceed"
      output.string = session.preview
      apply.title = "Run layout"
      apply.isHidden = false
    case .diagnostics: diagnostics()
    case .focus(let name):
      let matches = NSWorkspace.shared.runningApplications.filter {
        $0.bundleURL?.resolvingSymlinksInPath().path
          == URL(fileURLWithPath: apps[name]!).resolvingSymlinksInPath().path
      }
      guard matches.count == 1, let target = matches.first else {
        output.string = "Need one running instance of " + name + ". Try Open " + name + "."
        return
      }
      guard target.activate(options: []) else {
        output.string = "Could not switch to " + name
        return
      }
      output.string = "Checking foreground app…"
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
        guard self.commandID == requestID else { return }
        if NSWorkspace.shared.frontmostApplication?.processIdentifier == target.processIdentifier {
          self.output.string = "Verified · switched to " + name
          self.panel.orderOut(nil)
        } else {
          self.output.string = "Switch not verified. Check focus."
        }
      }
    case .apps:
      output.string =
        "Available here\n"
        + apps.keys.sorted().filter {
          FileManager.default.fileExists(atPath: apps[$0]!)
        }.joined(separator: ", ")
    case .help: help()
    case .local(let text): send(text)
    case .open(let names):
      let urls = names.compactMap { apps[$0].map { URL(fileURLWithPath: $0) } }
      guard urls.allSatisfy({ FileManager.default.fileExists(atPath: $0.path) }) else {
        output.string = "An app is missing. Nothing opened."
        return
      }
      output.string = ""
      for url in urls {
        NSWorkspace.shared.openApplication(at: url, configuration: NSWorkspace.OpenConfiguration())
        { app, error in
          DispatchQueue.main.async {
            guard self.layout == nil, requestID == self.commandID else { return }
            self.output.string +=
              (app?.bundleURL?.resolvingSymlinksInPath() == url.resolvingSymlinksInPath()
                && app?.isTerminated == false ? "Opened " : "Could not verify ")
              + url.deletingPathExtension().lastPathComponent + "\n"
          }
        }
      }
    case .teach(let name, let names):
      routines[name] = names
      output.string = "Saved locally. Start \(name) → \(names.joined(separator:", "))"
    case .forget(let name):
      routines.removeValue(forKey: name)
      output.string = "Routine removed."
    case .list:
      output.string =
        routines.isEmpty
        ? "No saved routines."
        : routines.keys.sorted().map {
          "Start " + $0 + " → " + routines[$0]!.joined(separator: ", ")
        }.joined(separator: "\n")
    case .window(let action): arrange(action)
    case .invalid:
      status.stringValue = "No matching command. Use Copy text for dictation."
      help()
    }
  }

  func arrange(_ action: String) {
    guard let target = previous, !target.isTerminated, let screen = panel.screen,
      let primary = NSScreen.screens.first
    else {
      output.string = "Open the panel from the window you want to move."
      return
    }
    guard AXIsProcessTrustedWithOptions(["AXTrustedCheckOptionPrompt": true] as CFDictionary) else {
      output.string =
        "Window placement needs Accessibility permission for Jarvis Companion. Then retry."
      return
    }
    let visible = screen.visibleFrame
    let frame = CGRect(
      x: visible.minX, y: primary.frame.maxY - visible.maxY,
      width: visible.width, height: visible.height)
    let expected: CGRect
    switch action {
    case "maximize": expected = frame
    case "center":
      expected = frame.insetBy(dx: floor(frame.width / 10), dy: floor(frame.height / 10))
    case "left half", "right half": expected = tileRect(frame, 2, action == "left half" ? 0 : 1)
    default:
      guard let i = ["top left", "top right", "bottom left", "bottom right"].firstIndex(of: action)
      else { return }
      expected = tileRect(frame, 4, i)
    }
    let desk = MacDesktop(panel, screen, single: expected)
    let window = MacDesktop.Target(target)
    func ready() -> Bool {
      guard desk.focused, desk.allowed, !target.isTerminated,
        let current = desk.current(window)
      else { return false }
      if let original = window.window {
        guard CFEqual(original, current) else { return false }
      } else {
        window.window = current
        AXUIElementSetMessagingTimeout(current, 0.35)
      }
      return desk.fullScreen(window) == false
    }
    guard ready() else {
      output.string = "Cannot verify the previous window. Check focus, display and full screen."
      return
    }
    if desk.matches(window, 0) {
      output.string = "Verified · already in position."
      return
    }
    guard desk.place(window, 0, resizeOnly: false) else {
      output.string = "Move stopped. Check the window and Accessibility."
      return
    }
    output.string = "Checking window position and size…"
    input.isEditable = false
    job = Task { @MainActor in
      defer {
        if !Task.isCancelled {
          self.job = nil
          self.input.isEditable = true
        }
      }
      for delay in [80, 170, 250] {
        try? await Task.sleep(nanoseconds: UInt64(delay) * 1_000_000)
        guard !Task.isCancelled else { return }
        guard ready() else { break }
        if desk.matches(window, 0) {
          self.output.string = "Verified · " + action
          return
        }
      }
      self.output.string =
        "Could not verify the requested frame. Check focus and minimum window size."
    }
  }
  func send(_ text: String) {
    let path = NSHomeDirectory() + "/.jarvis/companion.sock"
    let c = NWConnection(to: .unix(path: path), using: .tcp)
    connection = c
    output.string = "Contacting local Jarvis…"
    nonisolated func finish(_ result: String) {
      DispatchQueue.main.async {
        guard self.connection === c else { return }
        self.connection = nil
        c.cancel()
        self.output.string = result
      }
    }
    nonisolated func receive(_ accumulated: Data) {
      c.receive(minimumIncompleteLength: 1, maximumLength: 98304) { bytes, _, complete, error in
        let data = accumulated + (bytes ?? Data())
        if error != nil || data.count > 98304 {
          finish("Local response interrupted. Check Tasks before retrying.")
        } else if complete {
          finish(String(decoding: data, as: UTF8.self))
        } else {
          receive(data)
        }
      }
    }
    c.stateUpdateHandler = { state in
      if case .failed = state { finish("Jarvis unavailable. Check the local service.") }
    }
    c.start(queue: .main)
    c.send(
      content: Data((text + "\n").utf8),
      completion: .contentProcessed { error in
        if error != nil { finish("Could not reach Jarvis.") } else { receive(Data()) }
      })
    DispatchQueue.main.asyncAfter(deadline: .now() + 6) {
      finish("No response. Check Jarvis before repeating the command.")
    }
  }
  func stop() {
    generation += 1
    checking = false
    capture?.stop()
    capture?.inputNode.removeTap(onBus: 0)
    capture = nil
    request?.endAudio()
    request = nil
    recognition?.cancel()
    recognition = nil
    mic.title = "Dictate"
    input.isEditable = true
    status.stringValue = "Review your text before using it."
  }
  @objc func toggle() {
    guard job == nil else { return }
    discardLayout()
    needsNewWords = true
    if checking {
      stop()
      status.stringValue = "Dictation cancelled."
      return
    }
    if capture != nil {
      capture?.stop()
      capture?.inputNode.removeTap(onBus: 0)
      capture = nil
      request?.endAudio()
      mic.title = "Finishing"
      status.stringValue = "Finishing dictation…"
      let current = generation
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
        if self.generation == current { self.finishSpeech() }
      }
      return
    }
    guard recognition == nil else { return }
    guard recognizer?.supportsOnDeviceRecognition == true else {
      status.stringValue = "On-device speech unavailable. Type instead."
      return
    }
    generation += 1
    let id = generation
    commandID += 1
    checking = true
    mic.title = "Cancel"
    input.isEditable = false
    status.stringValue = "Checking microphone and speech access…"
    AVCaptureDevice.requestAccess(for: .audio) { granted in
      DispatchQueue.main.async {
        guard id == self.generation && self.panel.isVisible else { return }
        guard granted else {
          self.stop()
          self.status.stringValue = "Enable Microphone in Privacy & Security."
          return
        }
        SFSpeechRecognizer.requestAuthorization { permission in
          DispatchQueue.main.async {
            guard id == self.generation && self.panel.isVisible else { return }
            self.checking = false
            guard permission == .authorized else {
              self.stop()
              self.status.stringValue = "Enable Speech Recognition in Privacy & Security."
              return
            }
            self.begin(id)
          }
        }
      }
    }
  }
  func acceptWords(_ words: String, prefix: String, id: Int) {
    guard generation == id, !words.isEmpty else { return }
    needsNewWords = false
    transcribed = true
    input.stringValue = prefix + words
  }
  func finishSpeech() {
    stop()
    if transcribed {
      explain()
    } else {
      needsNewWords = true
      status.stringValue =
        heard
        ? "Sound detected. No words recognized. Try again."
        : "No signal. Check Sound → Input, mute and microphone access."
    }
  }
  func begin(_ id: Int) {
    heard = false
    transcribed = false
    mic.title = "Dictate"
    input.isEditable = true
    guard let recognizer = recognizer, recognizer.isAvailable,
      recognizer.supportsOnDeviceRecognition
    else {
      status.stringValue = "On-device speech unavailable. No network fallback."
      return
    }
    let engine = AVAudioEngine()
    let node = engine.inputNode
    let format = node.outputFormat(forBus: 0)
    guard format.sampleRate > 0 && format.channelCount > 0 else {
      status.stringValue = "Choose a microphone in Sound settings."
      return
    }
    let req = SFSpeechAudioBufferRecognitionRequest()
    req.requiresOnDeviceRecognition = true
    req.shouldReportPartialResults = true
    req.contextualStrings =
      ["Jarvis", "Workspace", "Briefing", "TextEdit"] + Array(routines.keys.prefix(30))
    var lastMeter = 0.0
    let prefix =
      input.stringValue.isEmpty || input.stringValue == lastCommand ? "" : input.stringValue + " "
    node.installTap(onBus: 0, bufferSize: 1024, format: nil) { buffer, _ in
      req.append(buffer)
      let now = ProcessInfo.processInfo.systemUptime
      guard now - lastMeter >= 0.1, let samples = buffer.floatChannelData?[0] else { return }
      lastMeter = now
      var peak: Float = 0
      for i in stride(from: 0, to: Int(buffer.frameLength), by: 8) {
        peak = max(peak, abs(samples[i]))
      }
      let level = min(10, Int(min(1, peak) * 100))
      DispatchQueue.main.async {
        guard self.generation == id, self.capture != nil else { return }
        if level > 0 { self.heard = true }
        self.status.stringValue =
          "● Listening  " + String(repeating: "▮", count: level)
          + String(repeating: "·", count: 10 - level) + "   ⌃⌥D to stop · 45s limit"
      }
    }
    capture = engine
    request = req
    recognition = recognizer.recognitionTask(with: req) { result, error in
      DispatchQueue.main.async {
        guard self.generation == id else { return }
        if let result = result {
          self.acceptWords(result.bestTranscription.formattedString, prefix: prefix, id: id)
        }
        if error != nil || result?.isFinal == true {
          self.finishSpeech()
          if error != nil && self.heard && !self.transcribed {
            self.status.stringValue = "Speech stopped. Check the on-device US English speech pack."
          }
        }
      }
    }
    do {
      try engine.start()
      mic.title = "Stop"
      input.isEditable = false
      status.stringValue = "● Listening on this Mac · Stop with ⌃⌥D · 45 second limit"
      DispatchQueue.main.asyncAfter(deadline: .now() + 45) {
        if self.generation == id && self.capture != nil { self.toggle() }
      }
    } catch {
      stop()
      status.stringValue = "Could not start the microphone."
    }
  }
}
let app = NSApplication.shared
let companion = MainActor.assumeIsolated { Companion() }
app.delegate = companion
app.setActivationPolicy(.accessory)
app.run()
