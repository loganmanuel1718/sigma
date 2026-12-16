#if SMOKE
  import AppKit
  import WebKit

  // Starts a separate test-only application, with a temporary document.
  @MainActor enum Smoke {
    static var output: Data?
    struct Failure: Error, CustomStringConvertible {
      let description: String
      init(_ reason: String) { description = reason }
    }

    static func ready(_ document: SigmaDocument) async throws -> WKWebView {
      for _ in 0..<80 {
        if document.isReady, let web = document.editor,
          let rendered = try await web.evaluateJavaScript("!!document.querySelector('.workspace')")
            as? Bool,
          rendered
        {
          return web
        }
        try await Task.sleep(nanoseconds: 100_000_000)
      }
      guard let view = document.editor else { throw Failure("WKWebView was released") }
      print(
        "URL", view.url as Any, "isLoading", view.isLoading, "window count",
        document.windowControllers.count)
      let text = try await view.evaluateJavaScript(
        "[document.readyState, location.href, document.body?.innerText.slice(0,120)]")
      throw Failure("Editor did not load. Page text: \(text ?? "missing")")
    }

    static func run(_ app: AppDelegate) async {
      do {
        let controller = NSDocumentController.shared
        let existing = controller.documents
        app.sample(nil)
        guard
          let document = controller.documents.first(where: { d in
            !existing.contains(where: { $0 === d })
          }) as? SigmaDocument
        else {
          throw Failure("No document created for the sample")
        }
        let web = try await ready(document)
        let count = try await web.evaluateJavaScript(
          "document.querySelectorAll('.frame-label').length")
        guard count as? Int == 2, !document.isDocumentEdited else {
          throw Failure(
            "Sample frames \(String(describing: count)), clean: \(!document.isDocumentEdited)")
        }
        print("PASS Sample document rendered in WKWebView")
        for _ in 0..<50 {
          if try await web.evaluateJavaScript("document.fonts.status === 'loaded'") as? Bool == true
          {
            break
          }
          try await Task.sleep(nanoseconds: 50_000_000)
        }
        let shot = WKSnapshotConfiguration()
        shot.snapshotWidth = 1280
        let image = try await web.takeSnapshot(configuration: shot)
        if let tiff = image.tiffRepresentation,
          let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
        {
          try png.write(
            to: Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent(
              "preview.png"))
        }
        _ = try await web.evaluateJavaScript(
          """
          window.alerts=[]
          new MutationObserver(() => {
            const toast=document.querySelector('.toast')
            if (toast) alerts.push(toast.textContent)
          }).observe(document.body,{childList:true,subtree:true})
          true
          """)
        document.send("export")
        for _ in 0..<50 {
          if try await web.evaluateJavaScript("!!document.querySelector('.export-data .primary')")
            as? Bool == true
          {
            break
          }
          try await Task.sleep(nanoseconds: 100_000_000)
        }
        guard
          try await web.evaluateJavaScript("!!document.querySelector('.export-data .primary')")
            as? Bool == true
        else {
          throw Failure("Native export command did not open the dialog")
        }
        _ = try await web.evaluateJavaScript(
          "document.querySelector('.export-data .primary')?.click(); true")
        for _ in 0..<80 {
          if output != nil { break }
          let info = try await web.evaluateJavaScript("alerts.join(' ')") as? String
          if let info, !info.isEmpty { throw Failure("Export returned: " + info) }
          try await Task.sleep(nanoseconds: 100_000_000)
        }
        guard let output, let png = NSBitmapImageRep(data: output), png.pixelsWide == 540,
          png.pixelsHigh == 720, output.count > 50000
        else {
          let text = try await web.evaluateJavaScript("document.body.innerText.slice(-170)")
          throw Failure("PNG export failed: \(text ?? "no details")")
        }
        print("PASS Native export received a 540 x 720 PNG")
        _ = try await web.evaluateJavaScript(
          "document.querySelector('[aria-label=\"New page\"]').click(); true")
        for _ in 0..<40 {
          if document.isDocumentEdited { break }
          try await Task.sleep(nanoseconds: 100_000_000)
        }
        guard document.isDocumentEdited else { throw Failure("Missing edited state") }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(
          UUID().uuidString + ".sigma")

        try await document.save(to: url, ofType: SigmaDocument.type, for: .saveOperation)
        let data = try Data(contentsOf: url)
        guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
          (json["pages"] as? [Any])?.count == 3
        else {
          throw Failure("Edited project did not persist")
        }
        document.close()
        let (opened, _) = try await controller.openDocument(withContentsOf: url, display: true)
        guard let reopened = opened as? SigmaDocument else {
          throw Failure("Document type mismatch")
        }
        let second = try await ready(reopened)
        let pages = try await second.evaluateJavaScript(
          "document.querySelectorAll('.page-row').length")
        guard pages as? Int == 3, !reopened.isDocumentEdited else {
          throw Failure("Reopened document does not match")
        }
        print("PASS Edited, saved and reopened .sigma via NSDocument")
        let new = try controller.openUntitledDocumentAndDisplay(true) as! SigmaDocument
        let third = try await ready(new)
        let blank = try await third.evaluateJavaScript(
          "document.querySelectorAll('.frame-label').length === 0")
        guard blank as? Bool == true, new !== reopened else {
          throw Failure("New window is not blank")
        }
        print("PASS Independent blank document window")
        new.close()
        reopened.close()
        try FileManager.default.removeItem(at: url)
        print("PASS Native smoke suite")
        exit(EXIT_SUCCESS)
      } catch {
        print("Smoke test failed: \(error)")
        exit(EXIT_FAILURE)
      }
    }
  }
#endif
