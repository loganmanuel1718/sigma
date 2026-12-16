import AppKit
import UniformTypeIdentifiers
import WebKit

@objc(SigmaDocument)
final class SigmaDocument: NSDocument {
  static let type = "org.sigmaeditor.design"
  private let editorURL = Bundle.main.url(forResource: "Sigma", withExtension: "html")!
  private let sample = AppDelegate.nextIsSample
  private var contents: String?
  private var initialized = false
  private var restartAttempts = 0
  private var title = "Untitled"
  private(set) var isReady = false
  private(set) weak var editor: WKWebView?

  override var displayName: String! {
    get { fileURL == nil && title != "Untitled" ? title : super.displayName }
    set { super.displayName = newValue }
  }

  override func read(from data: Data, ofType typeName: String) throws {
    guard let project = try JSONSerialization.jsonObject(with: data) as? [String: Any],
      project["version"] as? Int == 1,
      let name = project["name"] as? String,
      let pages = project["pages"] as? [[String: Any]], !pages.isEmpty,
      let json = String(data: data, encoding: .utf8)
    else { throw CocoaError(.fileReadCorruptFile) }
    title = name
    contents = json
  }

  override func data(ofType typeName: String) throws -> Data {
    guard initialized, let contents else { throw CocoaError(.fileWriteUnknown) }
    return Data(contents.utf8)
  }

  override func makeWindowControllers() {
    let configuration = WKWebViewConfiguration()
    configuration.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "sigma")
    let view = WKWebView(frame: .zero, configuration: configuration)
    editor = view
    view.navigationDelegate = self
    view.uiDelegate = self
    let area = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    let window = NSWindow(
      contentRect: NSRect(
        x: 0, y: 0, width: min(1480, area.width - 48), height: min(940, area.height - 80)),
      styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false
    )
    window.contentMinSize = NSSize(width: 840, height: 560)
    window.titlebarSeparatorStyle = .none
    window.appearance = NSAppearance(named: .aqua)
    window.contentView = view
    #if SMOKE
      window.isRestorable = false
    #endif
    window.center()
    let controller = NSWindowController(window: window)
    addWindowController(controller)
    window.makeFirstResponder(view)
    loadEditor()
  }

  override func close() {
    editor?.configuration.userContentController.removeScriptMessageHandler(
      forName: "sigma", contentWorld: .page)
    super.close()
  }

  private func loadEditor() {
    isReady = false
    editor?.loadFileURL(editorURL, allowingReadAccessTo: editorURL)
  }

  func send(_ command: String) {
    guard isReady, let view = editor else { return }
    // Let AppKit edit selected text and read the pasteboard only on user request.
    let actions = [
      "copy": "copy:", "paste": "paste:", "cut": "cut:", "all": "selectAll:", "undo": "undo:",
      "redo": "redo:",
    ]
    view.callAsyncJavaScript(
      """
      if (edit && document.activeElement?.matches('input,textarea,[contenteditable]')) return 'text'
      window.sigmaCommand(command)
      return 'canvas'
      """, arguments: ["command": command, "edit": actions[command] != nil], in: nil, in: .page
    ) { result in
      if case .success(let mode) = result, mode as? String == "text", let action = actions[command]
      {
        NSApp.sendAction(NSSelectorFromString(action), to: nil, from: view)
      }
    }
  }

  private func export(_ message: [String: Any], reply: @escaping (Any?, String?) -> Void) {
    guard let name = message["name"] as? String,
      let encoded = message["data"] as? String,
      let data = Data(base64Encoded: encoded),
      let window = editor?.window
    else {
      reply(nil, "Invalid export.")
      return
    }
    let types: [String: UTType] = ["png": .png, "jpg": .jpeg, "svg": .svg]
    let filename = name.replacingOccurrences(of: "/", with: "-").replacingOccurrences(
      of: ":", with: "-")
    guard let type = types[(filename as NSString).pathExtension] else {
      reply(nil, "Unsupported format.")
      return
    }
    #if SMOKE
      Smoke.output = data
      reply("saved", nil)
    #else
      let panel = NSSavePanel()
      panel.nameFieldStringValue = filename
      panel.allowedContentTypes = [type]
      panel.canCreateDirectories = true
      panel.beginSheetModal(for: window) { result in
        guard result == .OK, let url = panel.url else {
          reply("cancelled", nil)
          return
        }
        do {
          try data.write(to: url, options: .atomic)
          reply("saved", nil)
        } catch { reply(nil, error.localizedDescription) }
      }
    #endif
  }
}

extension SigmaDocument: WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate {
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let local = action.request.url?.standardizedFileURL == editorURL.standardizedFileURL
    decisionHandler(local && action.targetFrame?.isMainFrame == true ? .allow : .cancel)
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    isReady = false
    guard restartAttempts < 1 else {
      let failure = NSTextField(
        labelWithString: "Sigma couldn’t start WebKit. Close this window and reopen the document.")
      failure.alignment = .center
      webView.window?.contentView = failure
      return
    }
    restartAttempts += 1
    loadEditor()
  }

  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    guard frame.isMainFrame, let window = webView.window else {
      completionHandler(nil)
      return
    }
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.png, .jpeg, .gif, .webP, .svg]
    panel.beginSheetModal(for: window) { response in
      completionHandler(response == .OK ? panel.urls : nil)
    }
  }

  func userContentController(
    _ userContentController: WKUserContentController,
    didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void
  ) {
    guard message.webView === editor, message.frameInfo.isMainFrame,
      message.frameInfo.request.url?.standardizedFileURL == editorURL.standardizedFileURL,
      let request = message.body as? [String: Any], let action = request["action"] as? String
    else {
      reply(nil, "Invalid editor request.")
      return
    }
    switch action {
    case "read":
      reply(contents ?? (sample ? "sample" : "blank"), nil)
      return
    case "update":
      guard let json = request["json"] as? String, let name = request["title"] as? String else {
        reply(nil, "Invalid document.")
        return
      }
      let changed = isReady && contents != json
      contents = json
      initialized = true
      if name != title {
        title = name
        for controller in windowControllers { controller.synchronizeWindowTitleWithDocumentName() }
      }
      if changed { updateChangeCount(.changeDone) }
    case "ready":
      restartAttempts = 0
      isReady = initialized
    case "new": NSDocumentController.shared.newDocument(nil)
    case "restore": (NSApp.delegate as? AppDelegate)?.sample(nil)
    case "open": NSDocumentController.shared.openDocument(nil)
    case "save": save(nil)
    case "saveAs": saveAs(nil)
    case "export":
      export(request, reply: reply)
      return
    default:
      reply(nil, "Unknown editor request.")
      return
    }
    reply("ok", nil)
  }
}
