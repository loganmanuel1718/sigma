import { blank, layer, type Project, type Layer } from './model.ts'

const orange = '#FF592C',
  ink = '#171713',
  paper = '#F7F4E9',
  blue = '#2248EC'
const word = (
  text: string,
  x: number,
  y: number,
  w: number,
  size: number,
  fill: string,
  extra: Partial<Layer> = {},
) =>
  layer('text', text, x, y, w, size * 1.16, fill, {
    text,
    size,
    bold: 600,
    tracking: -0.045 * size,
    ...extra,
  })

export function example(): Project {
  const page = blank('Posters'),
    guide = blank('Style guide')
  function poster(x: number, first: boolean) {
    const color = first ? ink : blue,
      title = first ? 'Orbit' : 'Phase'
    const frame = layer(
      'frame',
      (first ? '01' : '02') + ' — ' + title,
      x,
      0,
      540,
      720,
      first ? orange : paper,
      { clip: true, grain: true },
    )
    const parent = frame.id
    const footer = layer('group', 'Footer', x + 34, 643, 472, 44, 'none', { parent })
    const label = first ? '01' : '02'
    const layers = [
      frame,
      footer,
      layer('globe', 'Globe', x + 34, 643, 54, 43, color, { parent: footer.id }),
      word('Forma Studio', x + 101, 644, 164, 18, color, { parent: footer.id, tracking: -0.7 }),
      word('Form Studies   /   Vol. ' + label, x + 102, 666, 185, 14, color, {
        parent: footer.id,
        bold: 500,
        tracking: -0.35,
      }),
      layer('barcode', 'Barcode', x + 396, 646, 110, 38, color, { parent: footer.id }),
      layer(
        first ? 'orbit' : 'wave',
        first ? 'Orbital rings' : 'Wave field',
        x + (first ? 12 : 0),
        first ? 148 : 136,
        first ? 516 : 540,
        first ? 478 : 502,
        color,
        { parent },
      ),
      layer('burst', 'Asterisk', x + 442, 36, 64, 64, color, { parent }),
      word('®', x + (first ? 322 : 383), 22, 42, 40, color, {
        parent,
        bold: 500,
        name: 'Registered mark',
      }),
      word(title, x + 26, 4, first ? 306 : 375, first ? 138 : 132, color, {
        parent,
        bold: 590,
        tracking: first ? -10 : -10.8,
      }),
    ]
    page.layers.push(...layers)
    return frame
  }
  const orbit = poster(0, true),
    phase = poster(594, false)
  orbit.target = phase.id
  phase.target = orbit.id
  const board = layer('frame', 'Forma — Identity', 0, 0, 820, 500, paper, { clip: true })
  const parent = board.id
  guide.layers.push(
    board,
    word('Forma Studio', 38, 24, 675, 92, ink, { parent, tracking: -7 }),
    layer('burst', 'Asterisk', 705, 47, 70, 70, ink, { parent, component: true }),
    word('Poster series     /     Color palette', 43, 168, 580, 22, ink, { parent, bold: 500 }),
  )
  ;[orange, blue, ink, paper].forEach((color, i) => {
    guide.layers.push(
      layer('rect', ['Vermilion', 'Cobalt', 'Carbon', 'Ivory'][i], 42 + i * 187, 222, 175, 182, color, {
        parent,
        stroke: i === 3 ? ink : undefined,
      }),
      word(color, 42 + i * 187, 421, 170, 20, ink, { parent, tracking: -0.3 }),
    )
  })
  return { version: 1, name: 'Forma — Poster Series', pages: [page, guide] }
}
