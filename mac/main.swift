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
    print("Synthetic dictation checks passed")
    exit(0)
  }
  RunLoop.main.run()
}

@MainActor final class Companion: NSObject, NSApplicationDelegate, NSWindowDelegate {
  let panel = NSPanel(
    contentRect: NSRect(x: 0, y: 0, width: 550, height: 390), styleMask: [.titled, .closable],
    backing: .buffered, defer: false)
  let input = NSTextField()
  let output = NSTextView(frame: NSRect(x: 0, y: 0, width: 490, height: 160))
  let status = NSTextField(labelWithString: "Ready · English (US) · On-device")
  let mic = NSButton()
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
    let title = NSTextField(labelWithString: "Jarvis  ·  V0.7")
    title.font = .systemFont(ofSize: 21, weight: .semibold)
    add(title, 20, 342, 228, 32)
    add(
      NSButton(title: "Quit Jarvis panel", target: self, action: #selector(quit)), 390, 342, 140, 32
    )
    apply.title = "Run layout"
    apply.target = self
    apply.action = #selector(runLayout)
    apply.bezelStyle = .rounded
    apply.isHidden = true
    add(apply, 255, 342, 132, 32)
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
    add(NSButton(title: "Run command", target: self, action: #selector(run)), 390, 217, 145, 34)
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
      send("status")
      DispatchQueue.main.asyncAfter(deadline: .now() + 7) {
        guard self.output.string == "Online" else {
          print("Bridge unavailable")
          exit(1)
        }
        print("Bridge online")
        self.input.stringValue = "Open Calculator"
        self.run()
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
      self.apply.isHidden = session.done
    }
  }
  var lastCommand = ""
  var previewName = ""
  @objc func help() {
    guard job == nil else { return }
    discardLayout()
    output.string = """
      Briefing   •   Tasks   •   Task call the garage
      Remember I prefer afternoon appointments
      Open Calendar and Notes   •   Left half   •   Right half   •   Maximize
      Split Notes and Safari   •   Teach focus to open Calendar and Notes
      Workspace focus → Preview, then Run layout   •   Start focus
        Routines   •   Forget routine focus
      Copy text returns to your app. Press ⌘V to paste.
      Apps: \(apps.keys.sorted().prefix(7).joined(separator:", "))
      \(apps.keys.sorted().dropFirst(7).joined(separator:", "))
      """
  }
  @objc func run() {
    guard job == nil else { return }
    discardLayout()
    guard !busy else {
      status.stringValue = "Stop dictation before running."
      return
    }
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
      let session = Layout(MacDesktop(panel, screen), names)
      layout = session
      previewName = name
      status.stringValue = "Preview · " + name + " · Choose Run layout to proceed"
      output.string = session.preview
      apply.title = "Run layout"
      apply.isHidden = false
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
            guard self.layout == nil else { return }
            self.output.string +=
              (app == nil ? "Could not open " : "Opened ")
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
    var value: CFTypeRef?
    guard
      AXUIElementCopyAttributeValue(
        AXUIElementCreateApplication(target.processIdentifier),
        kAXFocusedWindowAttribute as CFString, &value) == .success, let v = value,
      CFGetTypeID(v) == AXUIElementGetTypeID()
    else {
      output.string = "No movable window."
      return
    }
    let window = v as! AXUIElement
    let frame = screen.visibleFrame
    var size = CGSize(
      width: action == "maximize" ? frame.width : frame.width / 2, height: frame.height)
    var point = CGPoint(
      x: action == "right half" ? frame.midX : frame.minX, y: primary.frame.maxY - frame.maxY)
    let resized = AXUIElementSetAttributeValue(
      window, kAXSizeAttribute as CFString, AXValueCreate(.cgSize, &size)!)
    let moved = AXUIElementSetAttributeValue(
      window, kAXPositionAttribute as CFString, AXValueCreate(.cgPoint, &point)!)
    output.string =
      resized == .success && moved == .success
      ? "Window layout applied." : "The app rejected part or all of the layout."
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
    transcribed = true
    input.stringValue = prefix + words
  }
  func finishSpeech() {
    stop()
    if !transcribed {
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
    let prefix =
      input.stringValue.isEmpty || input.stringValue == lastCommand ? "" : input.stringValue + " "
    node.installTap(onBus: 0, bufferSize: 1024, format: nil) { buffer, _ in
      req.append(buffer)
      guard let samples = buffer.floatChannelData?[0] else { return }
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
