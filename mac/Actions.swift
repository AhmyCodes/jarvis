import Foundation

enum Action: Equatable {
  case workspace(String, [String])
  case open([String])
  case teach(String, [String])
  case forget(String)
  case list
  case local(String)
  case window(String)
  case invalid
}

let apps = [
  "notes": "/System/Applications/Notes.app",
  "calendar": "/System/Applications/Calendar.app",
  "reminders": "/System/Applications/Reminders.app",
  "calculator": "/System/Applications/Calculator.app",
  "textedit": "/System/Applications/TextEdit.app",
  "mail": "/System/Applications/Mail.app",
  "music": "/System/Applications/Music.app",
  "safari": "/Applications/Safari.app",
  "chrome": "/Applications/Google Chrome.app",
  "finder": "/System/Library/CoreServices/Finder.app",
  "cursor": "/Applications/Cursor.app",
  "spotify": "/Applications/Spotify.app",
  "pages": "/Applications/Pages.app",
  "numbers": "/Applications/Numbers.app",
  "preview": "/System/Applications/Preview.app",
]

func plan(_ text: String, _ routines: [String: [String]]) -> Action {
  let raw = text.trimmingCharacters(in: .whitespacesAndNewlines)
  guard !raw.isEmpty, raw.count <= 2000, !raw.contains(where: { $0.isNewline }) else {
    return .invalid
  }
  let key = raw.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: ".!?"))
  func targets(_ value: String) -> [String]? {
    let names = value.replacingOccurrences(of: "text edit", with: "textedit").replacingOccurrences(
      of: " and ", with: ","
    ).components(separatedBy: ",").map {
      $0.trimmingCharacters(in: .whitespaces)
    }
    guard (1...5).contains(names.count), Set(names).count == names.count,
      names.allSatisfy({ apps[$0] != nil })
    else { return nil }
    return names
  }
  if key == "routines" { return .list }
  if ["left half", "right half", "maximize"].contains(key) { return .window(key) }
  if key.hasPrefix("open "), let names = targets(String(key.dropFirst(5))) { return .open(names) }
  if key.hasPrefix("teach ") {
    let parts = key.dropFirst(6).components(separatedBy: " to open ")
    if parts.count == 2,
      parts[0].range(of: "^[a-z][a-z0-9 ]{0,35}$", options: .regularExpression) != nil,
      let names = targets(parts[1])
    {
      return .teach(parts[0], names)
    }
  }
  if key.hasPrefix("forget routine ") { return .forget(String(key.dropFirst(15))) }
  if key.hasPrefix("split "), let names = targets(String(key.dropFirst(6))), names.count == 2 {
    return .workspace("split", names)
  }
  if key.hasPrefix("workspace ") {
    let name = String(key.dropFirst(10))
    guard let names = routines[name], names.count == 2,
      targets(names.joined(separator: ",")) == names
    else { return .invalid }
    return .workspace(name, names)
  }
  if key.hasPrefix("start "), let names = routines[String(key.dropFirst(6))],
    let checked = targets(names.joined(separator: ","))
  {
    return .open(checked)
  }
  if [
    "brief", "briefing", "tasks", "show tasks", "my tasks", "show my tasks", "where are we",
    "what's next", "what’s next",
  ].contains(key)
    || ["task ", "add task ", "new task ", "remember "].contains(where: { key.hasPrefix($0) })
  {
    return .local(raw)
  }
  return .invalid
}
