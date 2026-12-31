import Foundation

@MainActor func workspaceTests() async {
  final class Fake: Desktop {
    var allowed = true
    var focused = true
    var stale = false
    var clamp = false
    var attempts = [Int]()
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
    var interrupted = false
    func fullScreen(_ target: String) -> Bool { full }
    func place(_ target: String, _ side: Int, resizeOnly: Bool) -> Bool {
      if clamp { precondition(resizeOnly == attempts.contains(side)) }
      if interrupted { focused = false }
      attempts.append(side)
      if clamp && attempts.filter({ $0 == side }).count == 1 { return true }
      if side == 0 || supported { placed.append(side) }
      return true  // A successful API return alone proves nothing.
    }
  }
  let action = plan("Workspace focus.", ["focus": ["notes", "calendar"]])
  precondition(action == .workspace("focus", ["notes", "calendar"]))
  for names in [["notes"], ["notes", "notes"], ["notes", "terminal"]] {
    precondition(plan("Workspace focus", ["focus": names]) == .invalid)
  }
  let clamped = Fake()
  clamped.clamp = true
  clamped.supported = true
  let split = Layout(clamped, ["notes", "calendar"])
  await split.run()
  precondition(split.done && clamped.attempts == [0, 0, 1, 1] && clamped.opened.count == 2)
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
  precondition(session.done && d.opened == ["notes", "calendar"] && d.placed == [0, 1])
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
