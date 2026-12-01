import ApplicationServices
import Foundation

guard (2...3).contains(CommandLine.arguments.count), let pid = Int32(CommandLine.arguments[1]), AXIsProcessTrusted() else {
    FileHandle.standardError.write(Data("Accessibility permission unavailable\n".utf8))
    exit(2)
}
func read<T>(_ node: AXUIElement, _ key: String, as type: T.Type) -> T? {
    var value: CFTypeRef?
    guard AXUIElementCopyAttributeValue(node, key as CFString, &value) == .success else { return nil }
    return value as? T
}
let app = AXUIElementCreateApplication(pid)
let external = CommandLine.arguments.last == "obsidian"
var hit = false
func scan(_ node: AXUIElement, _ depth: Int) {
    if depth > 12 || hit { return }
    let role = read(node, kAXRoleAttribute, as: String.self) ?? ""
    if role == "AXWebArea" { return }
    let labels = [kAXTitleAttribute, kAXDescriptionAttribute, kAXHelpAttribute].compactMap { read(node, $0, as: String.self) }
    let toolbarButton = !external && role == "AXPopUpButton" && labels.contains {
        $0.split(separator: "\n").first == "Export this chat"
    }
    let externalButton = external && role == "AXButton" && labels.contains {
        $0 == "Open Obsidian" || $0 == "Open Obsidian.app"
    }
    if toolbarButton || externalButton {
        let code = AXUIElementPerformAction(node, kAXPressAction as CFString)
        print(external ? "AXPress on Open Obsidian" : "AXPress on Chatmule toolbar action", code.rawValue)
        hit = code == .success
        return
    }
    for child in read(node, kAXChildrenAttribute, as: [AXUIElement].self) ?? [] { scan(child, depth + 1) }
}
for window in read(app, kAXWindowsAttribute, as: [AXUIElement].self) ?? [] { scan(window, 0) }
if !hit { exit(3) }
