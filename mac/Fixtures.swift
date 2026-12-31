import Foundation

@MainActor func workspaceTests() async {
  final class Fake: Desktop {
    var allowed = true
    var focused = true
    var stale = false
    var clamp = false
    var attempts = [Int]()
    var atDestination = true
    var afterPlace: (() -> Void)?
    func positioned(_ target: String, _ side: Int) -> Bool { atDestination }
    var supported = false
    var afterOpen: (() -> Void)?
    var opened = [String]()
    var placed = [Int]()
    func open(_ name: String) async -> String? {
      opened.append(name)
      afterOpen?()
      return name
    }
    func valid(_ target: String, _ name: String) -> Bool { !stale && target == name }
    func matches(_ target: String, _ side: Int) -> Bool { placed.contains(side) }
    var full = false
    var unknownState = false
    var interrupted = false
    func fullScreen(_ target: String) -> Bool? { unknownState ? nil : full }
    func place(_ target: String, _ side: Int, resizeOnly: Bool) -> Bool {
      if clamp { precondition(resizeOnly == attempts.contains(side)) }
      if interrupted { focused = false }
      attempts.append(side)
      afterPlace?()
      if clamp && attempts.filter({ $0 == side }).count == 1 { return true }
      if side == 0 || supported { placed.append(side) }
      return true  // A successful API return alone proves nothing.
    }
  }
  precondition(plan("Split Notes and Safari.", [:]) == .workspace("split", ["notes", "safari"]))
  for bad in [
    "split terminal and notes", "split notes and notes", "split notes and mail and safari",
  ] {
    precondition(plan(bad, [:]) == .invalid)
  }
  let action = plan("Workspace focus.", ["focus": ["notes", "calendar"]])
  precondition(action == .workspace("focus", ["notes", "calendar"]))
  for names in [["notes"], ["notes", "notes"], ["notes", "terminal"]] {
    precondition(plan("Workspace focus", ["focus": names]) == .invalid)
  }
  let drift = Fake()
  drift.supported = true
  drift.afterPlace = { [weak drift] in
    if drift?.attempts == [0, 1] { drift?.placed.removeAll { $0 == 0 } }
  }
  let interrupted = Layout(drift, ["notes", "calendar"])
  await interrupted.run()
  precondition(!interrupted.done && interrupted.message.contains("Preview again"))
  drift.placed.append(0)
  await interrupted.run()
  precondition(!interrupted.done && drift.attempts == [0, 1], "Expired preview was reused")
  let fresh = Layout(drift, ["notes", "calendar"])
  await fresh.run()
  precondition(fresh.done && drift.attempts == [0, 1])
  precondition(plan("Diagnostics.", [:]) == .diagnostics)
  precondition(plan("Can you please switch to Safari?", [:]) == .focus("safari"))
  precondition(plan("Switch to Terminal", [:]) == .invalid)
  precondition(plan("Switch to Notes and Safari", [:]) == .invalid)
  precondition(plan("Add a task to Buy tea", [:]) == .local("task Buy tea"))
  let four = ["notes", "calendar", "safari", "mail"]
  precondition(
    plan("Hey Jarvis, please tile Notes, Calendar, Safari and Mail.", [:])
      == .workspace("tile", four))
  precondition(plan("Workspace desk", ["desk": four]) == .workspace("desk", four))
  precondition(plan("Tile Notes and Safari and Mail and Music and Pages", [:]) == .invalid)
  precondition(plan("Could you open Google Chrome?", [:]) == .open(["chrome"]))
  precondition(plan("Remember when we met?", [:]) == .invalid)
  precondition(plan("What's on my plate?", [:]) == .local("inbox"))
  precondition(plan("Move this window to the left.", [:]) == .window("left half"))
  let frame = CGRect(x: -1537, y: 80, width: 1537, height: 901)
  for count in 2...4 {
    let boxes = (0..<count).map { tileRect(frame, count, $0) }
    precondition(boxes.allSatisfy { frame.contains($0) })
    precondition(
      boxes.reduce(CGFloat(0)) { $0 + $1.width * $1.height } == frame.width * frame.height)
    for i in boxes.indices {
      for j in 0..<i { precondition(!boxes[i].intersects(boxes[j])) }
    }
    let desk = Fake()
    desk.supported = true
    let group = Layout(desk, Array(four.prefix(count)))
    await group.run()
    precondition(group.done && desk.attempts == Array(0..<count))
  }
  let unknown = Fake()
  unknown.unknownState = true
  let uncertain = Layout(unknown, ["notes", "calendar"])
  await uncertain.run()
  precondition(!uncertain.done && unknown.attempts.isEmpty)
  let clamped = Fake()
  clamped.clamp = true
  clamped.supported = true
  let split = Layout(clamped, ["notes", "calendar"])
  await split.run()
  precondition(split.done && clamped.attempts == [0, 0, 1, 1] && clamped.opened.count == 2)
  let moved = Fake()
  moved.clamp = true
  moved.afterPlace = { [weak moved] in moved?.atDestination = false }
  let displaced = Layout(moved, ["notes", "calendar"])
  await displaced.run()
  precondition(moved.attempts == [0] && !displaced.done && displaced.message.contains("position"))
  for change in ["permission", "target", "full screen"] {
    let changed = Fake()
    changed.clamp = true
    changed.afterPlace = { [weak changed] in
      switch change {
      case "permission": changed?.allowed = false
      case "target": changed?.stale = true
      default: changed?.full = true
      }
    }
    let paused = Layout(changed, ["notes", "calendar"])
    await paused.run()
    precondition(changed.attempts == [0] && changed.opened == ["notes"] && !paused.done)
  }
  let blocked = Fake()
  blocked.full = true
  let limited = Layout(blocked, ["notes", "calendar"])
  await limited.run()
  precondition(limited.message.contains("Exit full screen") && blocked.attempts.isEmpty)
  blocked.full = false
  blocked.interrupted = true
  blocked.clamp = true
  await limited.run()
  precondition(blocked.attempts == [0] && !limited.done)
  let d = Fake()
  let session = Layout(d, ["notes", "calendar"])
  precondition(session.preview.contains("notes") && d.opened.isEmpty)
  d.allowed = false
  await session.run()
  precondition(d.opened.isEmpty && !session.done)
  d.allowed = true
  d.focused = false
  await session.run()
  precondition(d.opened.isEmpty)
  d.focused = true
  await session.run()
  precondition(d.placed == [0] && !session.done)
  precondition(d.attempts == [0, 1, 1])
  d.stale = true
  await session.run()
  precondition(d.placed == [0] && !session.done)
  d.stale = false
  d.supported = true
  await session.run()
  precondition(!session.done && session.expired)
  let renewed = Layout(d, ["notes", "calendar"])
  await renewed.run()
  precondition(renewed.done && d.placed == [0, 1])
  for loseFocus in [true, false] {
    let interrupted = Fake()
    interrupted.afterOpen = { [weak interrupted] in
      if loseFocus { interrupted?.focused = false } else { interrupted?.allowed = false }
    }
    let partial = Layout(interrupted, ["notes", "calendar"])
    await partial.run()
    precondition(interrupted.opened == ["notes"] && interrupted.placed.isEmpty && !partial.done)
    partial.cancelled = true
    interrupted.focused = true
    interrupted.allowed = true
    await partial.run()
    precondition(interrupted.placed.isEmpty && interrupted.opened.count == 1)
  }
  print("Synthetic workspace checks passed")
}
