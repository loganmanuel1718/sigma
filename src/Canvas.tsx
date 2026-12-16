import { useEffect, useRef, useState, type PointerEvent as ReactPointer } from 'react'
import { Hash, MessageCircle, Send, Trash2 } from 'lucide-react'
import { Scene, Texture, fontName } from './art'
import {
  ancestors,
  bounds,
  canvasAnchors,
  center,
  childrenOf,
  contains,
  copies,
  inside,
  intersects,
  layer,
  move,
  pathBox,
  pathData,
  resize,
  roots,
  rotate,
  rotatedBounds,
  subtree,
  uid,
  type Anchor,
  type Box,
  type Layer,
  type Point,
} from './model'
import type { Editor } from './editor'

type Drag = {
  mode: string
  start: Point
  base: Editor['state']
  camera: Editor['camera']
  id?: string
  handle?: string
  index?: number
  box?: Box
  moved?: boolean
}
const point = (e: { clientX: number; clientY: number }, el: HTMLElement) => ({
  x: e.clientX - el.getBoundingClientRect().left,
  y: e.clientY - el.getBoundingClientRect().top,
})
function rectangle(start: Point, end: Point, shift = false, alt = false) {
  let dx = end.x - start.x,
    dy = end.y - start.y
  if (shift) {
    const s = Math.max(Math.abs(dx), Math.abs(dy))
    dx = dx < 0 ? -s : s
    dy = dy < 0 ? -s : s
  }
  const x = alt ? start.x - Math.abs(dx) : Math.min(start.x, start.x + dx),
    y = alt ? start.y - Math.abs(dy) : Math.min(start.y, start.y + dy)
  return {
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(1, Math.round(Math.abs(dx) * (alt ? 2 : 1))),
    h: Math.max(1, Math.round(Math.abs(dy) * (alt ? 2 : 1))),
  }
}
const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const nameFor: Record<string, string> = {
  rect: 'Rectangle',
  frame: 'Frame',
  ellipse: 'Ellipse',
  star: 'Star',
  polygon: 'Triangle',
  arrow: 'Arrow',
  line: 'Line',
  text: 'Text',
  path: 'Vector',
  pencil: 'Pencil',
}
const round = (v: number) => Math.round(v * 100) / 100
export function Canvas({ e }: { e: Editor }) {
  const { workspace, ls, all, node, camera, ids, tool, box, selected, canEdit, editing, note } = e
  const { x, y, z } = camera
  const drag = useRef<Drag>(null)
  const touches = useRef(new Map<number, Point>())
  const pinch = useRef<{ distance: number; origin: Point; z: number } | null>(null)
  const [pan, setPan] = useState(false)
  const [marquee, mark] = useState<Box>()
  const [pen, points] = useState<Anchor[]>([]),
    [cursor, track] = useState<Point>()
  const [guides, guide] = useState<{ x?: number; y?: number }>({})
  const screen = (p: Point) => ({ left: x + p.x * z, top: y + p.y * z })
  const coords = (ev: ReactPointer) => e.world(point(ev, workspace.current!))
  const frameAt = (p: Point, exclude: string[] = []) =>
    ls.findLast(
      (n) => n.kind === 'frame' && !n.hidden && canEdit(n) && !exclude.includes(n.id) && contains(n, p),
    )
  const hit = (ev: ReactPointer | React.MouseEvent) => {
    const element =
      ev.target === workspace.current
        ? document.elementFromPoint(ev.clientX, ev.clientY)
        : (ev.target as Element)
    const id = element?.closest('[data-layer]')?.getAttribute('data-layer')
    const n = e.get(id || '')
    if (!n || ev.metaKey || ev.ctrlKey || ev.detail >= 2) return n
    return (
      ancestors(ls, n)
        .reverse()
        .find(
          (a) =>
            a.kind === 'group' &&
            !ids.includes(a.id) &&
            !selected.some((i) => ancestors(ls, i).includes(a)),
        ) ?? n
    )
  }
  const pick = (n: Layer, shift: boolean) =>
    shift ? (ids.includes(n.id) ? ids.filter((i) => i !== n.id) : [...ids, n.id]) : [n.id]
  function finish(closed = false, anchors = pen) {
    if (anchors.length > 1) {
      const b = pathBox(anchors)
      const n = layer('path', tool === 'pencil' ? 'Pencil' : 'Vector', b.x, b.y, b.w, b.h, 'none', {
        points: b.points,
        stroke: '#16171A',
        weight: 3,
        closed,
        parent: frameAt(anchors[0])?.id,
      })
      e.change((p) => {
        p.layers.push(n)
        return [n.id]
      })
    }
    points([])
    track(undefined)
    e.setDrawing(false)
    e.choose('select')
  }
  useEffect(() => {
    if (tool !== 'path' && tool !== 'pencil') {
      points([])
      track(undefined)
    }
  }, [tool])
  useEffect(() => {
    const el = workspace.current!
    function wheel(ev: WheelEvent) {
      ev.preventDefault()
      if (ev.ctrlKey || ev.metaKey || (!ev.deltaX && !ev.shiftKey && ev.deltaMode !== 0))
        e.zoom(z * Math.exp(-ev.deltaY * 0.01), point(ev, el))
      else if (!ev.deltaX && Math.abs(ev.deltaY) >= 50 && !ev.shiftKey)
        e.zoom(z * Math.exp(-ev.deltaY * 0.002), point(ev, el))
      else {
        e.auto.current = false
        e.view((c) => ({
          ...c,
          x: c.x - (ev.shiftKey ? ev.deltaY : ev.deltaX),
          y: c.y - (ev.shiftKey ? 0 : ev.deltaY),
        }))
      }
    }
    function down(ev: KeyboardEvent) {
      if (
        e.modal ||
        editing ||
        (ev.target instanceof HTMLElement && ev.target.closest('input,textarea,select'))
      )
        return
      if (ev.code === 'Space') {
        ev.preventDefault()
        setPan(true)
      }
      if (pen.length && (ev.key === 'Enter' || ev.key === 'Escape')) {
        ev.preventDefault()
        finish()
      }
    }
    function up(ev: KeyboardEvent) {
      if (ev.code === 'Space') setPan(false)
    }
    const blur = () => setPan(false)
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  })
  function start(ev: ReactPointer, mode: string, more: Partial<Drag> = {}) {
    ev.stopPropagation()
    ev.preventDefault()
    workspace.current!.setPointerCapture(ev.pointerId)
    drag.current = { start: coords(ev), base: e.state, camera, mode, ...more }
  }
  function down(ev: ReactPointer) {
    if (ev.button === 2) return
    if (ev.pointerType === 'touch' && tool === 'select') {
      touches.current.set(ev.pointerId, point(ev, workspace.current!))
      workspace.current!.setPointerCapture(ev.pointerId)
      if (touches.current.size >= 2) {
        const [a, b] = touches.current.values()
        pinch.current = {
          distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
          origin: e.world({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
          z,
        }
        drag.current = null
        e.setDrawing(false)
        mark(undefined)
        guide({})
        return
      }
    }
    if (editing) {
      if (node?.points) e.edit('')
      else (document.activeElement as HTMLElement)?.blur()
      return
    }
    if (note) e.comment(undefined)
    if (e.width <= 960) e.setSide('')
    const p = coords(ev)
    if (tool === 'hand' || pan || ev.button === 1) return start(ev, 'pan')
    if (tool === 'comment') {
      e.comment(p)
      return
    }
    if (tool === 'path' || tool === 'pencil') {
      if (tool === 'path' && pen.length >= 3 && Math.hypot(p.x - pen[0].x, p.y - pen[0].y) * z < 10)
        return finish(true)
      points([...pen, p])
      track(p)
      return start(ev, tool)
    }
    if (tool !== 'select') {
      const text = tool === 'text',
        line = tool === 'line' || tool === 'arrow'
      const name = nameFor[tool] + ' ' + (ls.filter((n) => n.kind === tool).length + 1)
      const n = layer(
        tool,
        name,
        Math.round(p.x),
        Math.round(p.y),
        text ? 130 : tool === 'frame' ? 390 : 100,
        text ? 42 : tool === 'frame' ? 700 : line ? 1 : 100,
        text ? '#18181B' : line ? 'none' : tool === 'frame' ? '#FFFFFF' : '#D1D5DD',
        {
          parent: tool === 'frame' ? undefined : frameAt(p)?.id,
          clip: tool === 'frame',
          ...(text
            ? { text: 'Text', size: 32, bold: 500 }
            : line
              ? {
                  stroke: '#18181B',
                  weight: 3,
                  points: [
                    { x: 0, y: 0 },
                    { x: 1, y: 0 },
                  ],
                }
              : {}),
        },
      )
      const doc = structuredClone(e.project)
      doc.pages.find((a) => a.id === e.page.id)!.layers.push(n)
      const base = { ...e.state, project: doc, ids: [n.id] }
      e.checkpoint()
      e.setDrawing(true)
      e.set(base)
      return start(ev, 'draw', { base, id: n.id })
    }
    const target = hit(ev)
    if (!target || !canEdit(target)) {
      if (!ev.shiftKey) e.select([])
      return start(ev, 'marquee')
    }
    const next = ids.includes(target.id) && !ev.shiftKey ? ids : pick(target, ev.shiftKey)
    e.select(next)
    if (!next.includes(target.id)) return
    start(ev, 'move', { base: { ...e.state, ids: next } })
  }
  function onMove(ev: ReactPointer) {
    if (pinch.current && touches.current.size >= 2) {
      touches.current.set(ev.pointerId, point(ev, workspace.current!))
      const [a, b] = touches.current.values()
      const { origin, distance, z: initial } = pinch.current
      const next = Math.min(32, Math.max(0.02, (initial * Math.hypot(a.x - b.x, a.y - b.y)) / distance))
      e.auto.current = false
      e.view({ x: (a.x + b.x) / 2 - origin.x * next, y: (a.y + b.y) / 2 - origin.y * next, z: next })
      return
    }
    const d = drag.current,
      p = coords(ev)
    if (!d) {
      if (pen.length) track(p)
      const id = tool === 'select' && !pan ? hit(ev)?.id || '' : ''
      if (e.hover !== id) e.setHover(id)
      return
    }
    const dx = p.x - d.start.x,
      dy = p.y - d.start.y
    if (d.mode === 'pan') {
      const m = point(ev, workspace.current!)
      e.auto.current = false
      e.view({ x: m.x - d.start.x * z, y: m.y - d.start.y * z, z })
      return
    }
    if (!d.moved && Math.hypot(dx, dy) * z < 2) return
    if (d.mode === 'path') {
      points([...pen.slice(0, -1), { ...d.start, dx, dy }])
      track(d.start)
      return
    }
    if (d.mode === 'pencil') {
      points([...pen, p])
      return
    }
    if (d.mode === 'marquee') {
      const r = rectangle(d.start, p)
      mark(r)
      const picked = ls.filter(
        (n) =>
          !n.hidden &&
          canEdit(n) &&
          (n.kind === 'frame'
            ? inside(r, n)
            : (!n.parent || e.get(n.parent)?.kind === 'frame') && intersects(r, rotatedBounds(n))),
      )
      e.select([...new Set([...(ev.shiftKey ? d.base.ids : []), ...picked.map((n) => n.id)])])
      return
    }
    if (!d.moved) {
      if (d.mode !== 'draw') {
        e.checkpoint(d.base)
        e.setDrawing(true)
        if (d.mode === 'move' && ev.altKey) {
          const doc = structuredClone(d.base.project),
            items = doc.pages.find((a) => a.id === e.page.id)!.layers
          const fresh = copies(subtree(items, d.base.ids), 0, 0, items)
          items.push(...fresh)
          d.base = {
            ...d.base,
            project: doc,
            ids: roots(
              fresh,
              fresh.map((n) => n.id),
            ).map((n) => n.id),
          }
        }
      }
      d.moved = true
    }
    e.change(
      (page, items) => {
        const layers = page.layers
        if (d.mode === 'anchor' || d.mode === 'tangent') {
          const n = items[0]
          const anchors = canvasAnchors(n)
          const a = anchors[d.index!]
          if (d.mode === 'tangent' || ev.altKey) {
            const sign = d.handle === 'in' ? -1 : 1
            a.dx = sign * (p.x - a.x)
            a.dy = sign * (p.y - a.y)
          } else {
            a.x += dx
            a.y += dy
          }
          Object.assign(n, pathBox(anchors), { angle: 0, flipX: false, flipY: false })
        } else if (d.mode === 'draw') {
          const n = items[0]
          if (n.kind === 'line' || n.kind === 'arrow') {
            const angle = (Math.round((Math.atan2(dy, dx) * 4) / Math.PI) * Math.PI) / 4,
              dist = Math.hypot(dx, dy)
            Object.assign(
              n,
              pathBox([
                d.start,
                ev.shiftKey
                  ? { x: d.start.x + dist * Math.cos(angle), y: d.start.y + dist * Math.sin(angle) }
                  : p,
              ]),
            )
          } else Object.assign(n, rectangle(d.start, p, ev.shiftKey, ev.altKey))
        } else if (d.mode === 'move') {
          const moving = items.filter((n) => !n.locked)
          let mx = Math.round(dx),
            my = Math.round(dy)
          if (ev.shiftKey) {
            if (Math.abs(dx) > Math.abs(dy)) my = 0
            else mx = 0
          }
          const b = bounds(moving.map(rotatedBounds))
          const lines: { x?: number; y?: number } = {}
          if (!ev.ctrlKey && !ev.metaKey && moving.length) {
            const targets = layers.filter(
              (a) =>
                !a.hidden &&
                !moving.includes(a) &&
                (a.parent === moving[0].parent || a.id === moving[0].parent),
            )
            for (const axis of ['x', 'y'] as const) {
              let best = 4 / z,
                adjust = 0
              const dim = axis === 'x' ? 'w' : 'h'
              for (const t of targets)
                for (const i of [0, 0.5, 1])
                  for (const j of [0, 0.5, 1]) {
                    const pos = t[axis] + i * t[dim],
                      diff = pos - (b[axis] + j * b[dim] + (axis === 'x' ? mx : my))
                    if (Math.abs(diff) < best) {
                      best = Math.abs(diff)
                      adjust = diff
                      lines[axis] = pos
                    }
                  }
              if (axis === 'x' && mx) mx += adjust
              if (axis === 'y' && my) my += adjust
            }
          }
          guide(lines)
          move(
            layers,
            moving.map((n) => n.id),
            mx,
            my,
          )
        } else if (d.mode === 'resize') {
          const b = d.box!,
            h = d.handle!,
            a = items.length === 1 ? items[0].angle || 0 : 0
          const vector = rotate({ x: dx, y: dy }, { x: 0, y: 0 }, -a)
          const east = h.includes('e'),
            west = h.includes('w'),
            south = h.includes('s'),
            north = h.includes('n')
          let w = Math.max(1, Math.round(b.w + (east ? vector.x : west ? -vector.x : 0)))
          let height = Math.max(1, Math.round(b.h + (south ? vector.y : north ? -vector.y : 0)))
          if (ev.shiftKey || e.ratio) {
            if (
              (east || west) &&
              ((!north && !south) || Math.abs(w / b.w - 1) > Math.abs(height / b.h - 1))
            )
              height = (b.h * w) / b.w
            else w = (b.w * height) / b.h
          }
          const mid = center(b)
          const c = rotate(
            {
              x: mid.x + (w - b.w) * (west ? -0.5 : east ? 0.5 : 0),
              y: mid.y + (height - b.h) * (north ? -0.5 : south ? 0.5 : 0),
            },
            mid,
            a,
          )
          resize(layers, items, b, { x: c.x - w / 2, y: c.y - height / 2, w, h: height })
        } else if (d.mode === 'rotate') {
          const c = center(d.box!),
            step = ev.shiftKey ? 15 : 1
          items[0].angle =
            Math.round(((Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI + 90) / step) * step
        }
      },
      false,
      d.base,
    )
  }
  function end(ev: ReactPointer) {
    touches.current.delete(ev.pointerId)
    if (touches.current.size < 2) pinch.current = null
    const d = drag.current
    if (!d) return
    drag.current = null
    mark(undefined)
    guide({})
    e.setDrawing(false)
    if (d.mode === 'pencil') return finish()
    if (d.mode === 'draw') {
      e.choose('select')
      if (node?.kind === 'text') e.edit(node.id)
      if (node?.kind === 'frame' && d.moved)
        e.change((p, [frame]) => {
          for (const child of childrenOf(p.layers))
            if (child !== frame && inside(frame, child) && !child.locked) child.parent = frame.id
        }, false)
    }
    if (d.mode === 'move' && d.moved) {
      const exclude = subtree(ls, ids).map((n) => n.id)
      const next = frameAt(coords(ev), exclude)
      if (
        selected.some(
          (n) =>
            n.kind !== 'frame' &&
            n.parent !== next?.id &&
            (!n.parent || e.get(n.parent)?.kind === 'frame'),
        )
      ) {
        e.change((_, items) => {
          for (const n of items)
            if (n.kind !== 'frame' && !n.locked && (!n.parent || e.get(n.parent)?.kind === 'frame'))
              n.parent = next?.id
        }, false)
      }
    }
  }
  const focus = e.get(editing),
    hover = e.get(e.hover)
  const overlay = (b: Box, a = 0) => ({
    ...screen(b),
    width: b.w * z,
    height: b.h * z,
    transform: 'rotate(' + a + 'deg)',
  })
  const cursorStyle =
    pan || tool === 'hand'
      ? 'grab'
      : tool === 'select'
        ? 'default'
        : tool === 'text'
          ? 'text'
          : 'crosshair'
  return (
    <div
      ref={workspace}
      className={'workspace' + (e.grid ? ' dots' : '')}
      style={{
        backgroundColor: e.page.background,
        backgroundPosition: x + 'px ' + y + 'px',
        cursor: cursorStyle,
      }}
      onPointerDown={down}
      onPointerMove={onMove}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={() => e.setHover('')}
      onDoubleClick={(ev) => {
        const n = hit(ev)
        if (n && canEdit(n)) {
          e.select([n.id])
          if (n.kind === 'text' || n.points) e.edit(n.id)
        }
      }}
      onContextMenu={(ev) => {
        ev.preventDefault()
        const n = hit(ev)
        if (n && !ids.includes(n.id)) e.select([n.id])
        e.menu({ name: n || ids.length ? 'layer' : 'canvas', x: ev.clientX, y: ev.clientY })
      }}
      onDragOver={(ev) => ev.preventDefault()}
      onDrop={(ev) => {
        ev.preventDefault()
        const p = e.world(point(ev, workspace.current!))
        const master = all.find((n) => n.id === ev.dataTransfer.getData('sigma'))
        if (master) e.instance(master, p)
        else if (ev.dataTransfer.files[0]) e.image(ev.dataTransfer.files[0], p)
      }}
    >
      <svg className="scene" width="100%" height="100%">
        {all.some((l) => l.grain) && <Texture prefix="art" />}
        <g transform={'translate(' + x + ' ' + y + ') scale(' + z + ')'}>
          <Scene layers={ls} all={all} prefix="art" />
          {pen.length > 0 && (
            <g fill="white" stroke="var(--accent)" strokeWidth={1.5 / z}>
              <path d={pathData(pen)} fill="none" />
              {tool === 'path' && (
                <>
                  {cursor && (
                    <path d={pathData([pen.at(-1)!, cursor])} fill="none" strokeDasharray={4 / z} />
                  )}
                  {pen.map((p, i) => (
                    <circle key={i} cx={p.x} cy={p.y} r={4 / z} />
                  ))}
                </>
              )}
            </g>
          )}
        </g>
      </svg>
      {e.frames.map((f) => (
        <button
          key={f.id}
          data-layer={f.id}
          className={'frame-label ' + (ids.includes(f.id) ? 'active' : '')}
          style={{ ...screen(f), maxWidth: f.w * z }}
        >
          <Hash size={13} />
          {f.name}
        </button>
      ))}
      {hover && !hover.hidden && !ids.includes(hover.id) && !drag.current && (
        <div className="hover-border" style={overlay(hover, hover.angle)} />
      )}
      {selected.length > 0 && !editing && !node?.hidden && !marquee && (
        <div
          className={'selection ' + (node?.component || node?.source ? 'purple' : '')}
          style={overlay(box, node?.angle)}
        >
          {selected.length > 1 &&
            selected.map((n) => (
              <div
                key={n.id}
                className="hover-border"
                style={{
                  left: (n.x - box.x) * z,
                  top: (n.y - box.y) * z,
                  width: n.w * z,
                  height: n.h * z,
                }}
              />
            ))}
          {tool === 'select' && !pan && selected.every(canEdit) && (
            <>
              {handles.map((h) => (
                <div
                  key={h}
                  className={'handle ' + h}
                  data-handle={h}
                  style={{ cursor: h + '-resize' }}
                  onPointerDown={(ev) => start(ev, 'resize', { handle: h, box })}
                />
              ))}
              {node && (
                <div
                  className="rotator"
                  title="Drag to rotate"
                  onPointerDown={(ev) => start(ev, 'rotate', { box })}
                />
              )}
            </>
          )}
          <span className="size-tag">
            {round(box.w)} × {round(box.h)}
          </span>
        </div>
      )}
      {guides.x !== undefined && <div className="guide vertical" style={{ left: x + guides.x * z }} />}
      {guides.y !== undefined && <div className="guide horizontal" style={{ top: y + guides.y * z }} />}
      {marquee && <div className="marquee" style={overlay(marquee)} />}
      {focus?.points && (
        <svg className="edit-nodes" width="100%" height="100%">
          <g
            transform={'translate(' + x + ' ' + y + ') scale(' + z + ')'}
            stroke="var(--accent)"
            fill="white"
            strokeWidth={1.5 / z}
          >
            <path d={pathData(canvasAnchors(focus), focus.closed)} fill="none" />
            {canvasAnchors(focus).map((a, index) => (
              <g key={index}>
                {!!(a.dx || a.dy) &&
                  [-1, 1].map((sign) => {
                    const cx = a.x + sign * (a.dx || 0),
                      cy = a.y + sign * (a.dy || 0)
                    return (
                      <g key={sign}>
                        <line x1={a.x} y1={a.y} x2={cx} y2={cy} strokeWidth={1 / z} />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={4 / z}
                          onPointerDown={(ev) =>
                            start(ev, 'tangent', { index, handle: sign < 0 ? 'in' : 'out' })
                          }
                        />
                      </g>
                    )
                  })}
                <circle
                  data-anchor={index}
                  cx={a.x}
                  cy={a.y}
                  r={5 / z}
                  onPointerDown={(ev) => start(ev, 'anchor', { index })}
                />
              </g>
            ))}
          </g>
        </svg>
      )}
      {focus?.kind === 'text' && (
        <textarea
          className="edit-text"
          autoFocus
          defaultValue={focus.text}
          onFocus={(ev) => ev.target.select()}
          style={{
            ...overlay(focus, focus.angle),
            width: Math.max(90, focus.w * z + 8),
            height: Math.max(36, focus.h * z + 6),
            fontFamily: fontName(focus),
            fontWeight: focus.bold,
            fontSize: (focus.size || 24) * z,
            letterSpacing: (focus.tracking || 0) * z,
            color: focus.fill,
            textAlign: focus.align === 'middle' ? 'center' : focus.align === 'end' ? 'right' : 'left',
            background: e.get(focus.parent || '')?.fill || 'white',
          }}
          onPointerDown={(ev) => ev.stopPropagation()}
          onDoubleClick={(ev) => ev.stopPropagation()}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' && !ev.shiftKey) ev.currentTarget.blur()
          }}
          onBlur={(ev) => {
            const text = ev.target.value || 'Text',
              size = focus.size || 24
            const ctx = document.createElement('canvas').getContext('2d')!
            ctx.font = (focus.bold || 400) + ' ' + size + 'px ' + fontName(focus)
            const lines = text.split('\n'),
              w = Math.ceil(
                Math.max(
                  ...lines.map((s) => ctx.measureText(s).width + s.length * (focus.tracking || 0)),
                ),
              )
            if (text !== focus.text)
              e.patch(
                {
                  text,
                  name: text.slice(0, 28),
                  w: Math.max(focus.w, w),
                  h: Math.ceil(size * 1.18 * lines.length),
                },
                [focus.id],
              )
            e.edit('')
          }}
        />
      )}
      {e.page.notes.map((n) => (
        <button
          key={n.id}
          style={screen(n)}
          className="pin"
          title={n.body}
          onPointerDown={(ev) => ev.stopPropagation()}
          onClick={() => e.comment(n)}
        >
          <MessageCircle size={16} />
        </button>
      ))}
      {note && (
        <form
          className="comment-pop panel"
          style={{
            left: Math.min(screen(note).left, (workspace.current?.clientWidth || 500) - 250),
            top: Math.min(screen(note).top + 10, (workspace.current?.clientHeight || 500) - 80),
          }}
          onPointerDown={(ev) => ev.stopPropagation()}
          onSubmit={(ev) => {
            ev.preventDefault()
            const body = String(new FormData(ev.currentTarget).get('body')).trim()
            if (!body) return
            e.change((p) => {
              p.notes = p.notes.filter((n) => n.id !== note.id)
              p.notes.push({ ...note, id: note.id || uid(), body })
            })
            e.choose('select')
          }}
        >
          <input
            name="body"
            placeholder="Add a comment"
            required
            autoFocus
            defaultValue={e.page.notes.find((n) => n.id === note.id)?.body}
          />
          {note.id && (
            <button
              type="button"
              title="Delete comment"
              onClick={() => {
                e.change((p) => {
                  p.notes = p.notes.filter((n) => n.id !== note.id)
                })
                e.comment(undefined)
              }}
            >
              <Trash2 />
            </button>
          )}
          <button title="Save comment">
            <Send />
          </button>
        </form>
      )}
    </div>
  )
}
