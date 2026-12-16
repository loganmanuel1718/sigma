import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import { PanelsTopLeft } from 'lucide-react'
import { example } from './example'
import { loadDraft, parseProject, snapshot } from './storage'
import { mac } from './mac'
import { blank } from './model'
import { useEditor } from './editor'
import { Canvas } from './Canvas'
import { Header, Toolbar, LayersPanel } from './Controls'
import { Inspector } from './Inspector'
import { Menu, Dialog } from './Overlays'
import type { Project } from './model'
import './styles.css'

function App({ start, shared }: { start: Project; shared: boolean }) {
  const e = useEditor(start, shared)
  return (
    <div className={'app side-' + e.side + (e.ui ? '' : ' focus')}>
      {e.ui && <Header e={e} />}
      <main>
        {e.ui && <LayersPanel e={e} />}
        <div className="stage">
          <Canvas e={e} />
          {e.ui ? (
            <>
              <Toolbar e={e} />
              <button className="help panel" title="Keyboard shortcuts" onClick={() => e.dialog('help')}>
                ?
              </button>
            </>
          ) : (
            <button className="help panel" title="Show interface" onClick={() => e.run('ui')}>
              <PanelsTopLeft size={17} />
            </button>
          )}
        </div>
        {e.ui && <Inspector e={e} />}
      </main>
      <input
        hidden
        type="file"
        accept=".sigma,application/json"
        ref={e.openFile}
        onChange={(ev) => {
          if (ev.target.files?.[0]) e.load(ev.target.files[0])
          ev.target.value = ''
        }}
      />
      <input
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
        ref={e.openImage}
        onChange={(ev) => {
          if (ev.target.files?.[0]) e.image(ev.target.files[0])
          ev.target.value = ''
        }}
      />
      {e.popup && <Menu e={e} />}
      {e.modal && <Dialog e={e} />}
      {e.toast && (
        <div className="toast" role="status">
          {e.toast}
        </div>
      )}
    </div>
  )
}
async function boot() {
  const shared = location.hash.startsWith('#snapshot=')
  const root = createRoot(document.getElementById('root')!)
  if (mac) {
    document.documentElement.classList.add('mac')
    try {
      const data = await mac.postMessage({ action: 'read' })
      const start: Project =
        data === 'sample'
          ? example()
          : data === 'blank'
            ? { version: 1, name: 'Untitled', pages: [blank('Page 1')] }
            : parseProject(data)
      // Initialize untitled windows as well, so Save works before the first edit.
      await mac.postMessage({ action: 'update', json: JSON.stringify(start), title: start.name })
      root.render(<App start={start} shared={false} />)
    } catch {
      root.render(
        <div className="mac-error">
          <h2>Unable to open design</h2>
          <p>This project may be damaged or from an unsupported version. Your file hasn't changed.</p>
        </div>,
      )
    }
    return
  }
  try {
    const start = shared ? await snapshot() : await loadDraft()
    root.render(<App start={start || example()} shared={shared} />)
  } catch {
    if (shared)
      root.render(
        <p>
          This snapshot could not be opened. <a href={location.pathname}>Return to your draft</a>
        </p>,
      )
    else root.render(<App start={example()} shared={false} />)
  }
}
void boot()
