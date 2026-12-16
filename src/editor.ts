import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ancestors,
  blank,
  bounds,
  center,
  childrenOf,
  clamp,
  copies,
  group,
  layer,
  layout,
  move,
  resize,
  roots,
  rotatedBounds,
  subtree,
  type Box,
  type Layer,
  type Page,
  type Point,
  type Project,
  type Tool,
} from './model'
import { dataURL, exportArt, parseProject, saveDraft, saveProject, shareURL } from './storage'
import { example } from './example'
import { mac } from './mac'

export type Popup = { name: string; x: number; y: number; node?: string }
export type Camera = Point & { z: number }
export type Modal =
  | 'share'
  | 'help'
  | 'new'
  | 'replace'
  | 'restore'
  | 'pageDelete'
  | 'profile'
  | 'preview'
  | 'export'
  | 'rename'
type State = { project: Project; pageId: string; ids: string[] }
const initial = (project: Project): State => ({
  project,
  pageId: project.pages[0].id,
  ids: project.pages[0].layers
    .filter((l) => l.kind === 'frame')
    .slice(0, 1)
    .map((l) => l.id),
})
export function useEditor(start: Project, shared: boolean) {
  const [state, set] = useState(() => initial(start))
  const { project, pageId, ids } = state,
    page = project.pages.find((p) => p.id === pageId)!,
    ls = page.layers
  const selected = roots(ls, ids),
    node = selected.length === 1 ? selected[0] : undefined
  const box = node ?? bounds(selected.map(rotatedBounds))
  const all = project.pages.flatMap((p) => p.layers)
  const past = useRef<State[]>([]),
    future = useRef<State[]>([]),
    clipboard = useRef<Layer[]>([])
  const [tool, setTool] = useState<Tool>('select'),
    [editing, edit] = useState(''),
    [hover, setHover] = useState('')
  const [popup, menu] = useState<Popup>(),
    [modal, dialog] = useState<Modal>()
  const [toast, message] = useState(''),
    [status, setStatus] = useState(mac ? 'Mac document' : 'Saved locally')
  const notify = (t: string) => {
    message('')
    requestAnimationFrame(() => message(t))
  }
  const [profile, setProfile] = useState(localStorage.getItem('sigma-name') || 'Local designer')
  const [preview, present] = useState('')
  const [camera, view] = useState<Camera>({ x: 0, y: 0, z: 1 })
  const [grid, setGrid] = useState(true),
    [ui, setUi] = useState(true),
    [side, setSide] = useState('')
  const [width, setWidth] = useState(window.innerWidth)
  const [collapsed, collapse] = useState<string[]>(() =>
    all.filter((n) => n.kind === 'group').map((n) => n.id),
  )
  const [pending, queue] = useState<Project>()
  const [proto, prototype] = useState(false)
  const [format, setFormat] = useState('PNG'),
    [scale, setScale] = useState(1)
  const [ratio, setRatio] = useState(false)
  const [note, comment] = useState<Point & { id?: string }>()
  const [drawing, setDrawing] = useState(false)
  const workspace = useRef<HTMLDivElement>(null),
    openFile = useRef<HTMLInputElement>(null),
    openImage = useRef<HTMLInputElement>(null)
  const auto = useRef(true)
  const dirty = useRef(false)
  const safe = async (fn: () => Promise<unknown>) => {
    try {
      await fn()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not complete action')
    }
  }
  const select = (ids: string[]) => {
    if (editing && !ids.includes(editing)) edit('')
    set((old) => ({ ...old, ids }))
  }
  const get = (id: string) => ls.find((n) => n.id === id)
  const canEdit = (n: Layer) => !n.locked && !ancestors(ls, n).some((a) => a.locked)
  const editable = selected.filter(canEdit)
  const checkpoint = (s: State = state) => {
    past.current = [...past.current.slice(-79), s]
    future.current = []
    dirty.current = true
  }
  function update(next: Project, nextIds = ids, nextPage = pageId, save = true) {
    if (save) checkpoint()
    set({ project: next, ids: nextIds, pageId: nextPage })
  }
  function change(
    fn: (page: Page, items: Layer[], doc: Project) => void | string[],
    save = true,
    base = state,
  ) {
    const doc = structuredClone(base.project)
    const p = doc.pages.find((p) => p.id === base.pageId)!
    const result = fn(p, roots(p.layers, base.ids), doc)
    layout(p.layers)
    update(doc, result || base.ids, p.id, save)
  }
  function patch(data: Partial<Layer>, targets = editable.map((n) => n.id)) {
    change((p) => {
      for (const n of p.layers) if (targets.includes(n.id)) Object.assign(n, data)
    })
  }
  function dimensions(next: Partial<Box>) {
    if (!editable.length) return
    const to = { x: box.x, y: box.y, w: box.w, h: box.h, ...next }
    if (ratio && next.w) to.h = (box.h * to.w) / box.w
    if (ratio && next.h) to.w = (box.w * to.h) / box.h
    change((p) =>
      resize(
        p.layers,
        roots(
          p.layers,
          editable.map((l) => l.id),
        ),
        box,
        to,
      ),
    )
  }
  function travel(redo = false) {
    const from = redo ? future : past,
      to = redo ? past : future
    const prev = from.current.pop()
    if (prev) {
      to.current.push(state)
      dirty.current = true
      set(prev)
      edit('')
      comment(undefined)
      setTool('select')
    }
  }
  const size = () => ({
    w: workspace.current?.clientWidth || 800,
    h: workspace.current?.clientHeight || 700,
  })
  function fit(selection = false, items?: Layer[]) {
    const { w, h } = size()
    const list =
      items ?? (selection && selected.length ? selected : childrenOf(ls).filter((n) => !n.hidden))
    const b = bounds(list.map(rotatedBounds))
    const z = list.length
      ? clamp(
          Math.floor(100 * Math.min((w - Math.min(98, w * 0.12)) / b.w, (h - 198) / b.h, 2)) / 100,
          0.02,
          16,
        )
      : 1
    view({
      x: Math.round(w / 2 - (list.length ? center(b).x * z : 0)),
      y: Math.round((h - 54) / 2 - (list.length ? center(b).y * z : 0)),
      z,
    })
    auto.current = !selection
  }
  function zoom(factor: number, at: Point = center({ x: 0, y: 0, ...size() })) {
    auto.current = false
    view((old) => {
      const z = clamp(factor, 0.02, 32)
      return { x: at.x - ((at.x - old.x) * z) / old.z, y: at.y - ((at.y - old.y) * z) / old.z, z }
    })
  }
  function world(p: Point) {
    return { x: (p.x - camera.x) / camera.z, y: (p.y - camera.y) / camera.z }
  }
  function choose(t: Tool) {
    edit('')
    menu(undefined)
    comment(undefined)
    setTool(t)
    if (width <= 960) setSide('')
  }
  function pageTo(id: string) {
    choose('select')
    set({ ...state, pageId: id, ids: [] })
  }
  function addPage() {
    const p = blank('Page ' + (project.pages.length + 1))
    update({ ...project, pages: [...project.pages, p] }, [], p.id)
  }
  function deletePage() {
    const pages = project.pages.filter((p) => p !== page)
    if (pages.some((p) => p.layers.some((n) => n.source && ls.some((l) => l.id === n.source))))
      return notify('Detach this page’s component instances first.')
    if (pages.length) update({ ...project, pages }, [], pages[0].id)
  }
  function replace(doc: Project) {
    if (!shared) checkpoint()
    set(initial(doc))
    queue(undefined)
    choose('select')
    collapse([])
    auto.current = true
    if (shared) {
      history.replaceState(null, '', location.pathname)
      void saveDraft(doc).then(() => location.reload())
    }
  }
  function remove() {
    if (!editable.length) return
    const deleting = subtree(
      ls,
      editable.map((n) => n.id),
    ).map((n) => n.id)
    if (all.some((n) => n.source && deleting.includes(n.source) && !deleting.includes(n.id)))
      return notify('Detach linked instances before deleting their component.')
    change((p) => {
      p.layers = p.layers.filter((n) => !deleting.includes(n.id))
      return []
    })
  }
  function duplicate(items = subtree(ls, ids), dx = 20, dy = 20) {
    if (!items.length) return
    const fresh = copies(items, dx, dy, ls)
    change((p) => {
      p.layers.push(...fresh)
      return roots(
        fresh,
        fresh.map((n) => n.id),
      ).map((n) => n.id)
    })
  }
  function arrange(dir: 1 | -1, extreme = false) {
    change((p, items) => {
      for (const item of dir === 1 ? [...items].reverse() : items) {
        const siblings = childrenOf(p.layers, item.parent)
        const to =
          siblings[extreme ? (dir === 1 ? siblings.length - 1 : 0) : siblings.indexOf(item) + dir]
        if (!to || to === item) continue
        const i = p.layers.indexOf(to)
        p.layers.splice(p.layers.indexOf(item), 1)
        p.layers.splice(i, 0, item)
      }
    })
  }
  function align(axis: 'x' | 'y', pct: number) {
    if (!editable.length) return
    const target = node ? (node.parent ? get(node.parent) : undefined) : box
    if (!target) return notify('Select multiple layers or a child in a frame.')
    const dim = axis === 'x' ? 'w' : 'h'
    change((p) => {
      for (const n of editable) {
        const delta = target[axis] - n[axis] + (target[dim] - n[dim]) * pct
        move(p.layers, [n.id], axis === 'x' ? delta : 0, axis === 'y' ? delta : 0)
      }
    })
  }
  function linked(n: Layer) {
    if (n.component && all.some((l) => l.source === n.id)) {
      notify('Detach this component’s instances first.')
      return true
    }
    return false
  }
  function wrap(flow = false, component = false) {
    if (node && component && (linked(node) || node.kind === 'instance')) {
      if (node.kind === 'instance') notify('Detach the instance before creating a component.')
      return
    }
    if (!editable.length) return
    if (node && flow && ['frame', 'group'].includes(node.kind))
      return patch({ flow: node.flow ? undefined : 'row' })
    if (node && component) return patch({ component: !node.component })
    change((p) => {
      const g = group(
        p.layers,
        editable.map((n) => n.id),
        flow,
      )
      if (g) {
        g.component = component
        return [g.id]
      }
    })
  }
  function ungroup() {
    if (!node || !canEdit(node) || linked(node)) return
    if (node.kind === 'instance') {
      const master = all.find((n) => n.id === node.source)
      if (!master) return
      const fresh = copies(subtree(all, [master.id]), node.x - master.x, node.y - master.y, ls)
      const root = fresh.find((n) => !n.parent || !fresh.some((k) => k.id === n.parent))!
      root.parent = node.parent
      root.component = false
      resize(fresh, [root], { ...root }, node)
      change((p) => {
        p.layers.splice(
          p.layers.findIndex((n) => n.id === node.id),
          1,
          ...fresh,
        )
        return [root.id]
      })
    } else if (node.kind === 'group' || node.kind === 'frame') {
      change((p) => {
        const kids = childrenOf(p.layers, node.id)
        for (const k of kids) k.parent = node.parent
        p.layers = p.layers.filter((n) => n.id !== node.id)
        return kids.map((n) => n.id)
      })
    }
  }
  function insert(n: Layer, at = world(center({ x: 0, y: 0, ...size() }))) {
    n.x = Math.round(at.x - n.w / 2)
    n.y = Math.round(at.y - n.h / 2)
    change((p) => {
      p.layers.push(n)
      return [n.id]
    })
    choose('select')
  }
  function instance(master: Layer, at?: Point) {
    insert(layer('instance', master.name, 0, 0, master.w, master.h, 'none', { source: master.id }), at)
  }
  function image(file: File, at?: Point) {
    void safe(async () => {
      if (!/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(file.type))
        throw Error('Use a PNG, JPEG, SVG, GIF or WebP image.')
      const src = await dataURL(file),
        img = new Image()
      img.src = src
      await img.decode()
      const factor = Math.min(
        1,
        (size().w * 0.65) / (camera.z * img.width),
        (size().h * 0.7) / (camera.z * img.height),
      )
      insert(
        layer(
          'image',
          file.name,
          0,
          0,
          Math.max(1, Math.round(img.width * factor)),
          Math.max(1, Math.round(img.height * factor)),
          'none',
          { src },
        ),
        at,
      )
    })
  }
  const frames = childrenOf(ls).filter((n) => n.kind === 'frame' && !n.hidden)
  function play() {
    const frame =
      frames.find((f) => f === node || (node && ancestors(ls, node).includes(f))) ?? frames[0]
    present(frame?.id || '')
    dialog('preview')
  }
  function run(cmd: string) {
    menu(undefined)
    if (
      mac &&
      (cmd === 'new' || cmd === 'open' || cmd === 'restore' || cmd === 'save' || cmd === 'saveAs')
    ) {
      void safe(() => mac!.postMessage({ action: cmd }))
      return
    }
    switch (cmd) {
      case 'new':
      case 'restore':
      case 'help':
      case 'share':
      case 'export':
      case 'rename':
      case 'profile':
      case 'pageDelete':
        dialog(cmd)
        break
      case 'open':
        openFile.current?.click()
        break
      case 'image':
        openImage.current?.click()
        break
      case 'play':
        play()
        break
      case 'copyLink':
        void safe(async () => {
          const link = await shareURL(project)
          await navigator.clipboard.writeText(link)
          notify('Snapshot link copied')
          dialog(undefined)
        })
        break
      case 'save':
        saveProject(project)
        break
      case 'download':
        dialog(undefined)
        void safe(async () => {
          const saved = await exportArt(
            ls,
            all,
            selected.length ? selected : childrenOf(ls),
            format,
            scale,
            node?.name || page.name,
          )
          if (saved) notify(format + ' exported')
        })
        break
      case 'undo':
        travel()
        break
      case 'redo':
        travel(true)
        break
      case 'fit':
        fit()
        break
      case 'fitSelected':
        fit(true)
        break
      case 'in':
        zoom(camera.z * 1.25)
        break
      case 'out':
        zoom(camera.z / 1.25)
        break
      case '100':
        zoom(1)
        break
      case 'grid':
        setGrid(!grid)
        break
      case 'ui':
        setUi(!ui)
        break
      case 'group':
        wrap()
        break
      case 'ungroup':
        ungroup()
        break
      case 'layout':
        wrap(true)
        break
      case 'component':
        wrap(false, true)
        break
      case 'instance':
        if (node) instance(node, { x: node.x + node.w * 1.5 + 24, y: node.y + node.h / 2 })
        break
      case 'lock':
        patch({ locked: !selected[0].locked }, ids)
        break
      case 'hide':
        patch({ hidden: !selected[0].hidden }, ids)
        break
      case 'delete':
        remove()
        break
      case 'duplicate':
        duplicate()
        break
      case 'front':
        arrange(1, true)
        break
      case 'back':
        arrange(-1, true)
        break
      case 'forward':
        arrange(1)
        break
      case 'backward':
        arrange(-1)
        break
      case 'cut':
      case 'copy':
        clipboard.current = structuredClone(subtree(ls, ids))
        if (cmd === 'cut') remove()
        else notify('Copied to Sigma')
        break
      case 'paste':
        if (!clipboard.current.length) notify('Copy a layer first')
        else duplicate(clipboard.current)
        break
      case 'all':
        select(
          childrenOf(ls, node?.parent)
            .filter((l) => !l.hidden && !l.locked)
            .map((n) => n.id),
        )
        break
    }
  }

  const command = useRef(run)
  command.current = run
  useLayoutEffect(() => {
    if (!mac) return
    window.sigmaCommand = (cmd) => {
      // The inspector and canvas text fields commit their edits on blur.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      setTimeout(() => command.current(cmd), 0)
    }
    void mac.postMessage({ action: 'ready' })
    return () => {
      delete window.sigmaCommand
    }
  }, [])
  const currentFit = useRef(fit)
  currentFit.current = fit
  useLayoutEffect(() => {
    let previous = size()
    const resize = () => {
      setWidth(window.innerWidth)
      // ResizeObserver also runs once on registration. Refitting the page on
      // that delayed notification can move the first shape under the pointer.
      const next = size()
      if (previous.w === next.w && previous.h === next.h) return
      previous = next
      if (auto.current) currentFit.current()
    }
    fit()
    const observer = new ResizeObserver(resize)
    observer.observe(workspace.current!)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [pageId, ui])
  useLayoutEffect(() => {
    document.title = project.name + ' · Sigma'
    if (!dirty.current || shared || drawing) return
    dirty.current = false
    if (mac) {
      void safe(() =>
        mac!.postMessage({ action: 'update', json: JSON.stringify(project), title: project.name }),
      )
      return
    }
    setStatus('Saving…')
    saveDraft(project)
      .then(() => setStatus('Saved locally'))
      .catch(() => {
        setStatus('Save failed')
        notify('Local save failed. Download a project copy.')
      })
  }, [project, drawing, shared])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => message(''), 3000)
      return () => clearTimeout(t)
    }
  }, [toast])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.isComposing || e.defaultPrevented) return
      if (e.key === 'Escape') {
        if (popup) menu(undefined)
        else if (modal) dialog(undefined)
        else if (note) comment(undefined)
        else if (editing) edit('')
        else if (drawing) return
        else if (tool !== 'select') choose('select')
        else if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
        else {
          select([])
          setSide('')
        }
        return
      }
      if (
        modal ||
        editing ||
        drawing ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      const k = e.key.toLowerCase(),
        mod = e.metaKey || e.ctrlKey,
        shift = e.shiftKey
      const commands: Record<string, string> = {
        z: shift ? 'redo' : 'undo',
        y: 'redo',
        x: 'cut',
        c: 'copy',
        a: 'all',
        d: 'duplicate',
        g: shift ? 'ungroup' : 'group',
        s: shift && mac ? 'saveAs' : 'save',
        o: 'open',
        e: 'export',
        u: 'ui',
        '[': 'back',
        ']': 'front',
      }
      const shortcuts: Record<string, Tool> = {
        v: 'select',
        h: 'hand',
        r: 'rect',
        o: 'ellipse',
        f: 'frame',
        t: 'text',
        p: shift ? 'pencil' : 'path',
        l: shift ? 'arrow' : 'line',
        c: 'comment',
      }
      if (mod && e.code === 'KeyK' && e.altKey) run('component')
      else if (mod && commands[k]) run(commands[k])
      else if (mod && k === 'v' && clipboard.current.length) run('paste')
      else if (mod && k === 'v') return
      else if (shift && k === 'a') run('layout')
      else if (shift && (e.code === 'Digit1' || e.code === 'Digit2')) fit(e.code === 'Digit2')
      else if (k === '+' || k === '=') run('in')
      else if (k === '-') run('out')
      else if (k === '0') zoom(1)
      else if (k === '[' || k === ']') arrange(k === ']' ? 1 : -1, shift)
      else if (k === 'backspace' || k === 'delete') remove()
      else if (k === '?') dialog('help')
      else if (k === 'enter' && mod) play()
      else if (k === 'enter' && node && canEdit(node)) {
        if (node.kind === 'text' || node.points) edit(node.id)
        else if (childrenOf(ls, node.id).length) select([childrenOf(ls, node.id).at(-1)!.id])
      } else if (!mod && shortcuts[k]) choose(shortcuts[k])
      else if (k.startsWith('arrow') && editable.length) {
        const step = shift ? 10 : 1
        change((p) =>
          move(
            p.layers,
            editable.map((n) => n.id),
            k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0,
            k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0,
          ),
        )
      } else return
      e.preventDefault()
    }
    function paste(e: ClipboardEvent) {
      if (modal || editing || (e.target instanceof HTMLElement && e.target.closest('input,textarea')))
        return
      const file = e.clipboardData?.files[0]
      const text = e.clipboardData?.getData('text/plain')
      if (file) image(file)
      else if (clipboard.current.length) run('paste')
      else if (text)
        insert(
          layer('text', text.slice(0, 25), 0, 0, Math.min(1000, text.length * 16), 32, '#191919', {
            text,
            size: 26,
          }),
        )
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  })
  return {
    state,
    set,
    project,
    page,
    ls,
    all,
    ids,
    selected,
    node,
    box,
    editable,
    canEdit,
    get,
    change,
    checkpoint,
    update,
    select,
    patch,
    dimensions,
    camera,
    view,
    zoom,
    world,
    auto,
    ui,
    width,
    side,
    setSide,
    workspace,
    openFile,
    openImage,
    grid,
    popup,
    menu,
    dialog,
    modal,
    run,
    tool,
    choose,
    editing,
    edit,
    hover,
    setHover,
    note,
    comment,
    drawing,
    setDrawing,
    toast,
    notify,
    status,
    collapsed,
    collapse,
    profile,
    setProfile,
    proto,
    prototype,
    ratio,
    setRatio,
    preview,
    present,
    frames,
    format,
    setFormat,
    scale,
    setScale,
    align,
    pageTo,
    addPage,
    instance,
    image,
    shared,
    canUndo: !!past.current.length,
    canRedo: !!future.current.length,
    load: (f: File) =>
      safe(async () => {
        queue(parseProject(await f.text()))
        dialog('replace')
      }),
    confirm: () => {
      if (modal === 'pageDelete') deletePage()
      if (modal === 'replace' && pending) replace(pending)
      if (modal === 'new') replace({ name: 'Untitled', pages: [blank('Page 1')], version: 1 })
      if (modal === 'restore') replace(example())
      dialog(undefined)
    },
  }
}
export type Editor = ReturnType<typeof useEditor>
