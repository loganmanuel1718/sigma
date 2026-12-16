import test from 'node:test'
import assert from 'node:assert/strict'
import {
  layer,
  group,
  move,
  resize,
  layout,
  roots,
  copies,
  pathBox,
  pathData,
  rotatedBounds,
  subtree,
} from '../src/model.ts'

test('subtree moves once and frames resize without distorting children', () => {
  const f = layer('frame', 'F', 0, 0, 100, 100, '#FFFFFF')
  const t = layer('text', 'Child', 10, 15, 30, 15, '#000000', { parent: f.id })
  const layers = [f, t]
  const selected = roots(layers, [f.id, t.id])
  assert.deepEqual(selected, [f])
  move(layers, [f.id, t.id], 1, 2)
  resize(layers, selected, { ...f }, { x: 0, y: 0, w: 200, h: 300 })
  assert.deepEqual([t.x, t.y, t.w, t.h], [10, 15, 30, 15])
})
test('auto layout propagates spacing and content changes to its group', () => {
  const a = layer('rect', 'A', 0, 0, 50, 40, '#FFFFFF'),
    b = layer('ellipse', 'B', 50, 30, 50, 50, '#000000')
  const layers = [a, b]
  const row = group(layers, [a.id, b.id], true)!
  const outer = group(layers, [row.id])!
  layout(layers)
  assert.equal(b.x, 62)
  assert.equal(outer.w, 144)
  a.w = 100
  row.gap = 10
  layout(layers)
  assert.equal(b.x, 110)
  assert.equal(outer.w, 192)
  row.flow = 'column'
  layout(layers)
  assert.equal(b.x, 0)
  assert.equal(b.y, 50)
})
test('copies remap nested parents and prototype links', () => {
  const a = layer('frame', 'A', 0, 0, 100, 100, 'none'),
    b = layer('frame', 'B', 200, 0, 100, 100, 'none', { target: a.id })
  const c = layer('rect', 'C', 0, 0, 50, 50, 'none', { parent: a.id })
  const ls = [a, b, c]
  const dup = copies(subtree(ls, [a.id, b.id]), 0, 12, ls)
  assert.equal(dup[2].parent, dup[0].id)
  assert.equal(dup[1].target, dup[0].id)
  assert.notEqual(dup[0].id, a.id)
  assert.equal(dup[2].y, 12)
})
test('normalized paths preserve negative slope and curved anchors', () => {
  const pts = [
    { x: 10, y: 10, dx: 1, dy: 1 },
    { x: 15, y: 0 },
  ]
  const b = pathBox(pts)
  assert.equal(b.y, 0)
  assert.equal(b.w, 6)
  assert.match(pathData(pts, true), /C11 11 15 0 15 0 C15 0 9 9 10 10Z/)
  assert.equal(Math.round(rotatedBounds(layer('rect', 'n', 0, 0, 8, 3, 'none', { angle: 90 })).w), 3)
})
