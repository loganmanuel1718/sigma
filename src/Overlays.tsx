import { mac } from './mac'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Download, Link2, X } from 'lucide-react'
import type { Editor } from './editor'
import { bounds, childrenOf, rotatedBounds } from './model'
import { Button, icons, labels, pens, shapes, shortcuts } from './Controls'
import { Export } from './Inspector'
import { Scene, Texture } from './art'

export function Menu({ e }: { e: Editor }) {
  const ref = useRef<HTMLDivElement>(null)
  const { x, y, name } = e.popup!
  const up = ['shapes', 'pens'].includes(name)
  useLayoutEffect(() => {
    const el = ref.current!,
      b = el.getBoundingClientRect()
    el.style.left = Math.max(6, Math.min(x, window.innerWidth - b.width - 8)) + 'px'
    el.style.top = Math.max(6, Math.min(up ? y - b.height : y, window.innerHeight - b.height - 8)) + 'px'
    const close = (ev: PointerEvent) => {
      if (!el.contains(ev.target as Node)) e.menu(undefined)
    }
    window.addEventListener('pointerdown', close, true)
    return () => window.removeEventListener('pointerdown', close, true)
  }, [x, y, name])
  function item(cmd: string, title: string, key?: string, disabled = false, checked = false) {
    return (
      <button role="menuitem" disabled={disabled} onClick={() => e.run(cmd)}>
        {title}
        {checked ? <Check size={14} /> : <kbd>{key}</kbd>}
      </button>
    )
  }
  const file = (
    <>
      {item('new', 'New design')}
      {item('open', 'Open project…', '⌘ O')}
      {item('save', mac ? 'Save' : 'Save a local copy', '⌘ S')}
      {mac && item('saveAs', 'Save As…', '⇧ ⌘ S')}
      {item('export', 'Export…', '⇧ ⌘ E')}
      <hr />
      {item('restore', 'Load sample project')}
    </>
  )
  const arrange = (
    <>
      {item('front', 'Bring to front', '⌘ ]')}
      {item('forward', 'Bring forward', ']')}
      {item('backward', 'Send backward', '[')}
      {item('back', 'Send to back', '⌘ [')}
    </>
  )
  const zoom = (
    <>
      {item('in', 'Zoom in', '+')}
      {item('out', 'Zoom out', '−')}
      {item('100', 'Zoom to 100%', '0')}
      {item('fit', 'Zoom to fit', '⇧ 1')}
      {item('fitSelected', 'Zoom to selection', '⇧ 2', !e.ids.length)}
      <hr />
      {item('grid', 'Dot grid', '', false, e.grid)}
    </>
  )
  return (
    <div className="panel menu" role="menu" ref={ref}>
      {name === 'main' && (
        <>
          <strong>Sigma</strong>
          <hr />
          {file}
          <hr />
          {item('ui', 'Toggle interface', '⌘ U')}
          {item('help', 'Keyboard shortcuts', '?')}
        </>
      )}
      {name === 'file' && (
        <>
          <strong>{e.shared ? 'Snapshot · edits temporary' : e.status}</strong>
          <hr />
          {file}
        </>
      )}
      {name === 'arrange' && arrange}
      {name === 'zoom' && zoom}
      {name === 'canvas' && (
        <>
          {item('paste', 'Paste', '⌘ V')}
          {item('all', 'Select all', '⌘ A')}
          <hr />
          {zoom}
        </>
      )}
      {name === 'layer' && (
        <>
          {item('cut', 'Cut', '⌘ X')}
          {item('copy', 'Copy', '⌘ C')}
          {item('paste', 'Paste', '⌘ V')}
          {item('duplicate', 'Duplicate', '⌘ D')}
          <hr />
          {item('group', 'Group selection', '⌘ G')}
          {(e.node?.kind === 'group' || e.node?.kind === 'frame' || e.node?.source) &&
            item('ungroup', e.node?.source ? 'Detach instance' : 'Ungroup', '⇧ ⌘ G')}
          {item('layout', e.node?.flow ? 'Remove auto layout' : 'Add auto layout', '⇧ A')}
          {item('component', e.node?.component ? 'Remove component' : 'Create component', '⌥ ⌘ K')}
          {e.node?.component && item('instance', 'Create instance')}
          <hr />
          {arrange}
          <hr />
          {item('lock', e.node?.locked ? 'Unlock' : 'Lock')}
          {item('hide', e.node?.hidden ? 'Show' : 'Hide')}
          {item('delete', 'Delete', '⌫')}
        </>
      )}
      {up &&
        (name === 'pens' ? pens : shapes).map((t) => {
          const Icon = icons[t]
          return (
            <button key={t} onClick={() => e.choose(t)}>
              <Icon size={16} />
              {labels[t]}
              <kbd>{shortcuts[t]}</kbd>
            </button>
          )
        })}
    </div>
  )
}

function Preview({ e }: { e: Editor }) {
  const { frames, preview, present, ls, all } = e
  const frame = frames.find((n) => n.id === preview),
    i = frames.indexOf(frame!)
  const list = frame ? [frame] : childrenOf(ls)
  const b = bounds(list.map(rotatedBounds))
  function step(by: number) {
    if (frames.length) present(frames[(i + by + frames.length) % frames.length].id)
  }
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowRight') step(1)
      if (ev.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <div className="presentation">
      <div className="preview-head">
        <span>{e.project.name}</span>
        <Button icon={X} title="Exit preview" onClick={() => e.dialog(undefined)} />
      </div>
      {list.length ? (
        <svg
          className="preview-scene"
          viewBox={[b.x, b.y, b.w, b.h].join(' ')}
          width="100%"
          height="100%"
          onClick={(ev) => {
            let el: Element | null = (ev.target as Element).closest('[data-layer]')
            while (el) {
              const n = e.get(el.getAttribute('data-layer')!)
              if (n?.target && frames.some((f) => n.target === f.id)) {
                present(n.target)
                return
              }
              el = el.parentElement?.closest('[data-layer]') || null
            }
          }}
        >
          <Texture prefix="preview" />
          <Scene {...{ layers: ls, all, prefix: 'preview', list }} />
        </svg>
      ) : (
        <p>Add a frame to preview your design.</p>
      )}
      <div className="preview-footer">
        {frames.length > 1 && (
          <Button title="Previous frame" icon={ChevronLeft} onClick={() => step(-1)} />
        )}
        {frame?.name || e.page.name}
        {frames.length > 1 && <Button title="Next frame" icon={ChevronRight} onClick={() => step(1)} />}
      </div>
    </div>
  )
}
export function Dialog({ e }: { e: Editor }) {
  const { modal: m, dialog } = e
  const [name, setName] = useState(e.profile)
  const close = () => dialog(undefined)
  if (m === 'preview') return <Preview e={e} />
  const confirm = m === 'replace' || m === 'new' || m === 'restore' || m === 'pageDelete'
  return (
    <div
      className="backdrop"
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget) close()
      }}
    >
      <div className="dialog panel" role="dialog" aria-modal>
        <div className="dialog-head">
          <h2>
            {
              {
                help: 'Keyboard shortcuts',
                profile: 'Your profile',
                new: 'Create a new design?',
                restore: 'Load sample project?',
                pageDelete: 'Delete page?',
                replace: 'Open this project?',
                share: 'Share design',
                export: 'Export',
                rename: 'Rename',
              }[m!]
            }
          </h2>
          <Button icon={X} title="Close" onClick={close} />
        </div>
        {m === 'share' && (
          <>
            {mac ? (
              <p>Save an editable copy of this design and share the .sigma file.</p>
            ) : location.protocol === 'file:' ? (
              <p>
                Download the project and send the file to someone who has Sigma. They can open it from
                the Sigma menu.
              </p>
            ) : (
              <>
                <p>
                  Share a snapshot of <strong>{e.project.name}</strong>. Anyone with the link and access
                  to this Sigma site can open a separate copy. Future edits stay local.
                </p>
                <button className="primary full" onClick={() => e.run('copyLink')}>
                  <Link2 /> Copy snapshot link
                </button>
              </>
            )}
            <button className="secondary full" onClick={() => e.run('save')}>
              <Download /> Download editable .sigma file
            </button>
          </>
        )}
        {m === 'profile' && (
          <form
            onSubmit={(ev) => {
              ev.preventDefault()
              if (name.trim()) {
                localStorage.setItem('sigma-name', name.trim())
                e.setProfile(name.trim())
                close()
              }
            }}
          >
            <label className="sub">Display name on this device</label>
            <input className="full" value={name} autoFocus onChange={(ev) => setName(ev.target.value)} />
            <button className="primary full">Save</button>
          </form>
        )}
        {m === 'export' && <Export e={e} />}
        {m === 'help' && (
          <div className="shortcut-list">
            {[
              ['Select / Hand', 'V / H'],
              ['Pan temporarily', 'Hold Space + drag'],
              ['Frame / Rectangle / Ellipse', 'F / R / O'],
              ['Line / Arrow', 'L / ⇧ L'],
              ['Text / Comment', 'T / C'],
              ['Pen / Pencil', 'P / ⇧ P'],
              ['Finish pen path', 'Enter or Esc'],
              ['Draw from center / Constrain', '⌥ / ⇧'],
              ['Select nested layer', '⌘ click'],
              ['Group / Ungroup', '⌘ G / ⇧ ⌘ G'],
              ['Duplicate', '⌘ D or ⌥ drag'],
              ['Auto layout', '⇧ A'],
              ['Create component', '⌥ ⌘ K'],
              ['Zoom to fit / selection', '⇧ 1 / ⇧ 2'],
              ['Undo / Redo', '⌘ Z / ⇧ ⌘ Z'],
              ['Export', '⇧ ⌘ E'],
              ['Present', '⌘ Enter'],
              ['Toggle interface', '⌘ U'],
            ].map(([s, k]) => (
              <div key={s}>
                {s}
                <kbd>{k}</kbd>
              </div>
            ))}
            <p>On Windows and Linux, use Ctrl for ⌘ and Alt for ⌥.</p>
          </div>
        )}
        {confirm && (
          <>
            <p>
              {m === 'pageDelete'
                ? 'Remove “' + e.page.name + '” and all its layers?'
                : 'This will replace the current local draft. Download a copy first to keep it as a separate project.'}
            </p>
            {m !== 'pageDelete' && (
              <button className="secondary full" onClick={() => e.run('save')}>
                <Download /> Save a local copy
              </button>
            )}
            <div className="actions">
              <button className="secondary" onClick={close}>
                Cancel
              </button>
              <button className="primary" onClick={e.confirm}>
                {m === 'new' ? 'New design' : m === 'pageDelete' ? 'Delete page' : 'Open'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
