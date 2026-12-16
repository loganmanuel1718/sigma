export type Point = { x: number; y: number }
export type Box = Point & { w: number; h: number }
export type Anchor = Point & { dx?: number; dy?: number }
export const kinds = [
  'frame',
  'rect',
  'ellipse',
  'line',
  'arrow',
  'star',
  'polygon',
  'path',
  'text',
  'image',
  'group',
  'instance',
  'orbit',
  'wave',
  'burst',
  'barcode',
  'globe',
] as const
export type Kind = (typeof kinds)[number]
export type Tool = Kind | 'select' | 'hand' | 'comment' | 'pencil'
export type Layer = Box & {
  id: string
  name: string
  kind: Kind
  parent?: string
  fill: string
  stroke?: string
  weight?: number
  radius?: number
  opacity?: number
  angle?: number
  flipX?: boolean
  flipY?: boolean
  fillOpacity?: number
  hidden?: boolean
  locked?: boolean
  clip?: boolean
  shadow?: boolean
  grain?: boolean
  text?: string
  size?: number
  family?: string
  bold?: number
  tracking?: number
  align?: 'start' | 'middle' | 'end'
  src?: string
  points?: Anchor[]
  closed?: boolean
  target?: string
  flow?: 'row' | 'column'
  gap?: number
  padding?: number
  component?: boolean
  source?: string
}
export type Note = Point & { id: string; body: string }
export type Page = { id: string; name: string; layers: Layer[]; notes: Note[]; background: string }
export type Project = { version: 1; name: string; pages: Page[] }
export const uid = () => 's' + crypto.randomUUID().replaceAll('-', '')
export const blank = (name: string): Page => ({
  id: uid(),
  name,
  layers: [],
  notes: [],
  background: '#F1F2F4',
})
export const layer = (
  kind: Kind,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  extra?: Partial<Layer>,
): Layer => ({ id: uid(), kind, name, x, y, w, h, fill, ...extra })
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
export const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
export function rotate(p: Point, origin: Point, degrees: number) {
  if (!degrees) return { x: p.x, y: p.y }
  const a = (degrees * Math.PI) / 180,
    x = p.x - origin.x,
    y = p.y - origin.y
  return {
    x: origin.x + x * Math.cos(a) - y * Math.sin(a),
    y: origin.y + x * Math.sin(a) + y * Math.cos(a),
  }
}
export function bounds(items: Box[]): Box {
  if (!items.length) return { x: 0, y: 0, w: 1, h: 1 }
  const x = Math.min(...items.map((b) => b.x)),
    y = Math.min(...items.map((b) => b.y))
  return {
    x,
    y,
    w: Math.max(1, Math.max(...items.map((b) => b.x + b.w)) - x),
    h: Math.max(1, Math.max(...items.map((b) => b.y + b.h)) - y),
  }
}
export function rotatedBounds(n: Layer): Box {
  if (!n.angle) return n
  const a = (n.angle * Math.PI) / 180,
    s = Math.abs(Math.sin(a)),
    c = Math.abs(Math.cos(a)),
    w = n.w * c + n.h * s,
    h = n.w * s + n.h * c
  return { x: n.x + (n.w - w) / 2, y: n.y + (n.h - h) / 2, w, h }
}
export const contains = (b: Box, p: Point) =>
  p.x >= b.x && p.y >= b.y && p.x <= b.x + b.w && p.y <= b.y + b.h
export const inside = (b: Box, n: Box) => contains(b, n) && contains(b, { x: n.x + n.w, y: n.y + n.h })
export const intersects = (a: Box, b: Box) =>
  a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y
export function ancestors(layers: Layer[], n: Layer) {
  const chain: Layer[] = []
  let current = n
  while (current.parent) {
    const parent = layers.find((l) => l.id === current.parent)
    if (!parent || chain.includes(parent)) break
    chain.push(parent)
    current = parent
  }
  return chain
}
export const childrenOf = (ls: Layer[], id?: string) => ls.filter((n) => n.parent === id)
export const roots = (ls: Layer[], ids: string[]) =>
  ls.filter((n) => ids.includes(n.id) && !ancestors(ls, n).some((a) => ids.includes(a.id)))
export function subtree(ls: Layer[], ids: string[]) {
  const set = new Set(ids)
  const visit = (id: string) => {
    for (const n of childrenOf(ls, id))
      if (!set.has(n.id)) {
        set.add(n.id)
        visit(n.id)
      }
  }
  ids.forEach(visit)
  return ls.filter((n) => set.has(n.id))
}
export function move(ls: Layer[], ids: string[], dx: number, dy: number) {
  for (const n of subtree(ls, ids)) {
    n.x += dx
    n.y += dy
  }
}
export function resize(ls: Layer[], nodes: Layer[], from: Box, to: Box) {
  const sx = to.w / from.w,
    sy = to.h / from.h
  for (const root of nodes) {
    const dx = to.x + (root.x - from.x) * sx - root.x,
      dy = to.y + (root.y - from.y) * sy - root.y
    for (const n of subtree(ls, [root.id])) {
      if (n !== root && root.kind === 'frame' && nodes.length === 1) {
        n.x += dx
        n.y += dy
        continue
      }
      n.x = to.x + (n.x - from.x) * sx
      n.y = to.y + (n.y - from.y) * sy
      n.w = Math.max(1, n.w * sx)
      n.h = Math.max(1, n.h * sy)
      if (n.size && (n !== root || Math.abs(sx - sy) < 0.001)) n.size = Math.max(1, n.size * sy)
    }
  }
}
export function layout(ls: Layer[]) {
  // Process from the leaves so outer groups see the final size of every child.
  const parents = ls
    .filter((n) => n.kind === 'group' || n.flow)
    .sort((a, b) => ancestors(ls, b).length - ancestors(ls, a).length)
  for (const n of parents) {
    const children = childrenOf(ls, n.id)
    if (!children.length) continue
    if (n.flow) {
      const row = n.flow === 'row',
        pad = n.padding ?? 16
      let cursor = pad
      for (const child of children) {
        move(ls, [child.id], n.x + (row ? cursor : pad) - child.x, n.y + (row ? pad : cursor) - child.y)
        cursor += (row ? child.w : child.h) + (n.gap ?? 12)
      }
      const b = bounds(children)
      n.w = b.w + pad * 2
      n.h = b.h + pad * 2
    } else if (n.kind === 'group') Object.assign(n, bounds(children.map(rotatedBounds)))
  }
}
export function copies(items: Layer[], dx: number, dy: number, into: Layer[]) {
  const ids = new Map(items.map((n) => [n.id, uid()]))
  return items.map((n) => ({
    ...n,
    id: ids.get(n.id)!,
    x: n.x + dx,
    y: n.y + dy,
    parent: n.parent ? (ids.get(n.parent) ?? into.find((l) => l.id === n.parent)?.id) : undefined,
    source: n.source ? (ids.get(n.source) ?? n.source) : undefined,
    target: n.target ? (ids.get(n.target) ?? n.target) : undefined,
  }))
}
export function group(ls: Layer[], ids: string[], flow = false) {
  const items = roots(ls, ids)
  if (!items.length) return
  const b = bounds(items.map(rotatedBounds)),
    pad = flow ? 16 : 0
  const g = layer(
    flow ? 'frame' : 'group',
    flow ? 'Auto layout' : 'Group',
    b.x - pad,
    b.y - pad,
    b.w + 2 * pad,
    b.h + 2 * pad,
    'none',
    {
      parent: items.every((n) => n.parent === items[0].parent) ? items[0].parent : undefined,
      flow: flow ? 'row' : undefined,
    },
  )
  ls.splice(ls.indexOf(items[items.length - 1]) + 1, 0, g)
  items.forEach((n) => (n.parent = g.id))
  return g
}
export function pathBox(points: Anchor[]) {
  const b = bounds(
    points.flatMap((p) =>
      [-1, 1].map((sign) => ({ x: p.x + (p.dx || 0) * sign, y: p.y + (p.dy || 0) * sign, w: 0, h: 0 })),
    ),
  )
  return {
    ...b,
    points: points.map((p) => ({
      x: (p.x - b.x) / b.w,
      y: (p.y - b.y) / b.h,
      dx: (p.dx || 0) / b.w,
      dy: (p.dy || 0) / b.h,
    })),
  }
}
export function pathData(pts: Anchor[], close = false) {
  const list = close ? [...pts, pts[0]] : pts
  return (
    list
      .map((p, i) => {
        if (!i) return 'M' + p.x + ' ' + p.y
        const a = list[i - 1]
        return a.dx || a.dy || p.dx || p.dy
          ? 'C' +
              [
                a.x + (a.dx || 0),
                a.y + (a.dy || 0),
                p.x - (p.dx || 0),
                p.y - (p.dy || 0),
                p.x,
                p.y,
              ].join(' ')
          : 'L' + p.x + ' ' + p.y
      })
      .join(' ') + (close ? 'Z' : '')
  )
}

// Convert normalized control points to canvas coordinates before editing. Reboxing
// the result can then change the path's bounds without moving any other point.
export function canvasAnchors(layer: Layer): Anchor[] {
  const { w, h, x, y, flipX, flipY, angle = 0 } = layer
  return (layer.points || []).map((p) => {
    const xy = rotate(
      { x: x + (flipX ? 1 - p.x : p.x) * w, y: y + (flipY ? 1 - p.y : p.y) * h },
      center(layer),
      angle,
    )
    const delta = rotate(
      { x: (p.dx || 0) * w * (flipX ? -1 : 1), y: (p.dy || 0) * h * (flipY ? -1 : 1) },
      { x: 0, y: 0 },
      angle,
    )
    return { ...xy, dx: delta.x, dy: delta.y }
  })
}
