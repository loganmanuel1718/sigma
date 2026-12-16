import AppKit

@MainActor final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
  static var nextIsSample = false
  private let recent = NSMenu(title: "Open Recent")
  private let documents = NSDocumentController.shared
  private var current: SigmaDocument? {
    NSApp.keyWindow?.windowController?.document as? SigmaDocument
  }

  func applicationWillFinishLaunching(_ notification: Notification) {
    buildMenus()
  }

  func applicationShouldOpenUntitledFile(_ sender: NSApplication) -> Bool {
    #if SMOKE
      return false
    #else
      return true
    #endif
  }

  func applicationOpenUntitledFile(_ sender: NSApplication) -> Bool {
    sample(nil)
    return true
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    #if SMOKE
      Task { await Smoke.run(self) }
    #else
      NSApp.activate()
    #endif
  }

  @objc func sample(_ sender: Any?) {
    Self.nextIsSample = true
    defer { Self.nextIsSample = false }
    do {
      _ = try documents.openUntitledDocumentAndDisplay(true)
    } catch { NSApp.presentError(error) }
  }

  @objc private func editorCommand(_ sender: NSMenuItem) {
    guard let command = sender.representedObject as? String else { return }
    current?.send(command)
  }

  @objc private func openRecent(_ sender: NSMenuItem) {
    guard let url = sender.representedObject as? URL else { return }
    documents.openDocument(withContentsOf: url, display: true) { _, _, error in
      if let error { NSApp.presentError(error) }
    }
  }

  func menuNeedsUpdate(_ menu: NSMenu) {
    menu.removeAllItems()
    for url in documents.recentDocumentURLs {
      let item = add(menu, url.lastPathComponent, #selector(openRecent), target: self)
      item.representedObject = url
      item.toolTip = url.path
    }
    if !menu.items.isEmpty { menu.addItem(.separator()) }
    add(
      menu, "Clear Menu", #selector(NSDocumentController.clearRecentDocuments(_:)),
      target: documents)
  }

  @discardableResult private func add(
    _ menu: NSMenu, _ title: String, _ action: Selector,
    _ key: String = "", _ flags: NSEvent.ModifierFlags = .command, target: AnyObject? = nil
  ) -> NSMenuItem {
    let item = menu.addItem(withTitle: title, action: action, keyEquivalent: key)
    item.keyEquivalentModifierMask = flags
    item.target = target
    return item
  }

  private func buildMenus() {
    let main = NSMenu()
    NSApp.mainMenu = main
    func section(_ title: String) -> NSMenu {
      let item = main.addItem(withTitle: title, action: nil, keyEquivalent: "")
      let menu = NSMenu(title: title)
      item.submenu = menu
      return menu
    }
    func command(
      _ menu: NSMenu, _ title: String, _ action: String, _ key: String = "",
      _ flags: NSEvent.ModifierFlags = .command
    ) {
      let item = add(menu, title, #selector(editorCommand), key, flags, target: self)
      item.representedObject = action
    }
    let app = section("Sigma")
    add(app, "About Sigma", #selector(NSApplication.orderFrontStandardAboutPanel(_:)))
    app.addItem(.separator())
    add(app, "Hide Sigma", #selector(NSApplication.hide(_:)), "h")
    add(
      app, "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h",
      [.option, .command])
    add(app, "Show All", #selector(NSApplication.unhideAllApplications(_:)))
    app.addItem(.separator())
    add(app, "Quit Sigma", #selector(NSApplication.terminate(_:)), "q")

    let file = section("File")
    add(file, "New Design", #selector(NSDocumentController.newDocument(_:)), "n", target: documents)
    add(file, "Open…", #selector(NSDocumentController.openDocument(_:)), "o", target: documents)
    recent.delegate = self
    file.addItem(withTitle: "Open Recent", action: nil, keyEquivalent: "").submenu = recent
    add(file, "Open Sample Design", #selector(sample), target: self)
    file.addItem(.separator())
    add(file, "Close", #selector(NSWindow.performClose(_:)), "w")
    command(file, "Save", "save", "s")
    command(file, "Save As…", "saveAs", "s", [.command, .shift])
    file.addItem(.separator())
    command(file, "Place Image…", "image", "i", [.command, .shift])
    command(file, "Export…", "export", "e", [.command, .shift])

    let edit = section("Edit")
    command(edit, "Undo", "undo", "z")
    command(edit, "Redo", "redo", "z", [.command, .shift])
    edit.addItem(.separator())
    command(edit, "Cut", "cut", "x")
    command(edit, "Copy", "copy", "c")
    command(edit, "Paste", "paste", "v")
    command(edit, "Select All", "all", "a")
    command(edit, "Duplicate", "duplicate", "d")

    let view = section("View")
    command(view, "Zoom In", "in", "=")
    command(view, "Zoom Out", "out", "-")
    command(view, "Actual Size", "100", "0")
    command(view, "Zoom to Fit", "fit", "1", [.shift])
    command(view, "Zoom to Selection", "fitSelected", "2", [.shift])
    view.addItem(.separator())
    command(view, "Toggle Grid", "grid")
    command(view, "Toggle Interface", "ui", "u")
    command(view, "Present", "play", "\r")
    add(
      view, "Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f",
      [.command, .control])

    let window = section("Window")
    add(window, "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")
    add(window, "Zoom", #selector(NSWindow.performZoom(_:)))
    add(window, "Bring All to Front", #selector(NSApplication.arrangeInFront(_:)))
    NSApp.windowsMenu = window
    let help = section("Help")
    command(help, "Keyboard Shortcuts", "help", "/", [.command, .shift])
    add(help, "Licenses", #selector(licenses), target: self)
    NSApp.helpMenu = help
  }

  @objc private func licenses(_ sender: Any?) {
    for file in ["LICENSE", "THIRD-PARTY-NOTICES.txt"] {
      if let url = Bundle.main.url(forResource: file, withExtension: nil) {
        NSWorkspace.shared.open(url)
      }
    }
  }
}

extension AppDelegate: NSMenuItemValidation {
  func validateMenuItem(_ item: NSMenuItem) -> Bool {
    item.action != #selector(editorCommand) || current?.isReady == true
  }
}
