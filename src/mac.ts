// The message handler is present only in the bundled macOS editor.
// macOS owns the file URL. The editor only passes document content and commands.
type Request =
  | { action: 'read' | 'new' | 'restore' | 'open' | 'save' | 'saveAs' | 'ready' }
  | { action: 'update'; json: string; title: string }
  | { action: 'export'; data: string; name: string }

interface MacBridge {
  postMessage(message: Request): Promise<string>
}
declare global {
  interface Window {
    webkit?: { messageHandlers?: { sigma?: MacBridge } }
    sigmaCommand?: (command: string) => void
  }
}
export const mac = location.protocol === 'file:' ? window.webkit?.messageHandlers?.sigma : undefined
