import { memo } from 'react'
import { childrenOf, pathData, type Layer } from './model'

const tau = Math.PI * 2
function radial(count: number, inner: number) {
  return Array.from({ length: count * 2 }, (_, i) => {
    const a = (tau * i) / (count * 2),
      r = i % 2 ? inner : 50
    return 50 + Math.sin(a) * r + ',' + (50 - Math.cos(a) * r)
  }).join(' ')
}

// The print illustrations stay vector at every zoom and in SVG exports.
function Illustration({ kind }: { kind: Layer['kind'] }) {
  switch (kind) {
    case 'burst':
      return Array.from({ length: 6 }, (_, i) => (
        <rect
          key={i}
          x={44.5}
          y={0}
          width={11}
          height={100}
          transform={'rotate(' + 30 * i + ' 50 50)'}
        />
      ))
    case 'globe':
      return (
        <g fill="none" stroke="currentColor" strokeWidth={3.2}>
          {[48, 33, 13].map((rx) => (
            <ellipse key={rx} cx={50} cy={50} rx={rx} ry={48} />
          ))}
          <path d="M2 50H98M9 25H91M9 75H91" />
        </g>
      )
    case 'barcode':
      return Array.from({ length: 55 }, (_, i) => {
        const w = [0.9, 0.44, 1.44, 0.65, 0.47, 1.46, 0.83, 1.32, 0.8, 0.53, 0.4][i % 11]
        return <rect key={i} x={i * 1.82} width={w} height={100} />
      })
    case 'orbit':
      return (
        <g fill="none" stroke="currentColor" strokeWidth={0.82} transform="rotate(-38 50 50)">
          {Array.from({ length: 46 }, (_, i) => {
            const a = (i * tau) / 46,
              cx = 50 + 10 * Math.cos(a),
              cy = 50 + 15 * Math.sin(a)
            return (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx={22}
                ry={34}
                transform={'rotate(' + ((i * 360) / 46 + 45) + ' ' + cx + ' ' + cy + ')'}
              />
            )
          })}
        </g>
      )
    case 'wave':
      return (
        <g fill="none" stroke="currentColor" strokeWidth={1.06}>
          {Array.from({ length: 29 }, (_, i) => {
            const t = i / 28
            const points = Array.from({ length: 121 }, (_, j) => {
              const u = j / 120
              return (
                (u * 100).toFixed(2) +
                ',' +
                (50 + 23 * Math.sin(tau * u - 1.5 * t) + 40 * (t - 0.5)).toFixed(2)
              )
            })
            return <polyline key={i} points={points.join(' ')} />
          })}
        </g>
      )
    case 'star':
      return <polygon points={radial(5, 22)} />
    case 'polygon':
      return <polygon points="50,0 100,100 0,100" />
  }
}
const Shape = memo(Illustration)
export const fontName = (l: Layer) =>
  l.family && l.family !== 'Inter' ? l.family : '"Inter Variable", Inter, Arial, sans-serif'
export function Content({ n }: { n: Layer }) {
  const { w, h, radius = 0 } = n
  switch (n.kind) {
    case 'group':
    case 'instance':
      return null
    case 'frame':
    case 'rect':
      return <rect width={w} height={h} rx={radius} />
    case 'ellipse':
      return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} />
    case 'text': {
      const size = n.size || 24
      return (
        <text
          x={0}
          y={0}
          fontFamily={fontName(n)}
          fontSize={size}
          letterSpacing={n.tracking || 0}
          fontWeight={n.bold || 400}
          textAnchor={n.align || 'start'}
          xmlSpace="preserve"
        >
          {(n.text || '').split('\n').map((line, i) => (
            <tspan
              key={i}
              x={n.align === 'middle' ? w / 2 : n.align === 'end' ? w : 0}
              y={size * (0.95 + i * 1.18)}
            >
              {line}
            </tspan>
          ))}
        </text>
      )
    }
    case 'image':
      return <image href={n.src} width={w} height={h} preserveAspectRatio="none" />
    case 'path':
    case 'line':
    case 'arrow': {
      const pts = (
        n.points ?? [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ]
      ).map((p) => ({ x: p.x * w, y: p.y * h, dx: (p.dx || 0) * w, dy: (p.dy || 0) * h }))
      const end = pts[pts.length - 1],
        start = pts[0]
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d={pathData(pts, n.closed)} />
          {n.kind === 'arrow' && (
            <path
              transform={
                'translate(' +
                end.x +
                ' ' +
                end.y +
                ') rotate(' +
                (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI +
                ')'
              }
              d="M-12 -6L0 0L-12 6"
              fill="none"
            />
          )}
        </g>
      )
    }
    default:
      return (
        <g transform={'scale(' + w / 100 + ' ' + h / 100 + ')'}>
          <Shape kind={n.kind} />
        </g>
      )
  }
}

export function grainURL() {
  const c = document.createElement('canvas')
  c.width = c.height = 180
  const ctx = c.getContext('2d')!,
    pixels = ctx.createImageData(180, 180)
  let r = 123
  for (let i = 0; i < pixels.data.length; i += 4) {
    r = (r * 16807) % 2147483647
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = r % 2 ? 255 : 0
    pixels.data[i + 3] = Math.floor(r % 18)
  }
  ctx.putImageData(pixels, 0, 0)
  return c.toDataURL()
}
let grain = ''
export function Texture({ prefix }: { prefix: string }) {
  grain ||= grainURL()
  return (
    <defs>
      <pattern id={prefix + 'paper'} width={180} height={180} patternUnits="userSpaceOnUse">
        <image width={180} height={180} href={grain} />
      </pattern>
    </defs>
  )
}

type SceneProps = {
  layers: Layer[]
  all: Layer[]
  prefix: string
  list?: Layer[]
  locked?: boolean
  instance?: boolean
}
export function Scene({
  layers,
  all,
  prefix,
  list = childrenOf(layers),
  locked = false,
  instance = false,
}: SceneProps) {
  return (
    <>
      {list.map((n) => {
        if (n.hidden) return null
        const disabled = locked || n.locked
        const master =
          n.kind === 'instance' && !instance
            ? all.find((l) => l.id === n.source && l.component)
            : undefined
        const kids = childrenOf(layers, n.id)
        const id = prefix + n.id
        const rect = <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={n.radius || 0} />
        return (
          <g
            key={n.id}
            data-layer={instance || disabled ? undefined : n.id}
            opacity={(n.opacity ?? 100) / 100}
            pointerEvents={disabled ? 'none' : undefined}
            style={n.shadow ? { filter: 'drop-shadow(0px 5px 6px #0003)' } : undefined}
            transform={
              (n.angle
                ? 'rotate(' + n.angle + ' ' + (n.x + n.w / 2) + ' ' + (n.y + n.h / 2) + ') '
                : '') +
              (n.flipX || n.flipY
                ? 'translate(' +
                  (n.flipX ? 2 * n.x + n.w : 0) +
                  ' ' +
                  (n.flipY ? 2 * n.y + n.h : 0) +
                  ') scale(' +
                  (n.flipX ? -1 : 1) +
                  ' ' +
                  (n.flipY ? -1 : 1) +
                  ')'
                : '')
            }
          >
            {n.clip && <clipPath id={id}>{rect}</clipPath>}
            <g clipPath={n.clip ? 'url(#' + id + ')' : undefined}>
              <g
                transform={'translate(' + n.x + ' ' + n.y + ')'}
                fill={n.fill}
                fillOpacity={(n.fillOpacity ?? 100) / 100}
                color={n.fill}
                stroke={n.stroke || 'none'}
                strokeWidth={n.weight ?? 1}
              >
                <Content n={n} />
              </g>
              {n.kind !== 'group' && !disabled && !instance && (
                <rect x={n.x} y={n.y} width={n.w} height={n.h} fill="transparent" />
              )}
              {master && (
                <g
                  pointerEvents="none"
                  transform={
                    'translate(' +
                    n.x +
                    ' ' +
                    n.y +
                    ') scale(' +
                    n.w / master.w +
                    ' ' +
                    n.h / master.h +
                    ') translate(' +
                    -master.x +
                    ' ' +
                    -master.y +
                    ')'
                  }
                >
                  <Scene all={all} layers={all} prefix={id} list={[master]} instance />
                </g>
              )}
              {kids.length > 0 && (
                <Scene {...{ layers, all, prefix, list: kids, locked: disabled, instance }} />
              )}
              {n.grain && (
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.w}
                  height={n.h}
                  fill={'url(#' + prefix + 'paper)'}
                  pointerEvents="none"
                  rx={n.radius || 0}
                />
              )}
            </g>
          </g>
        )
      })}
    </>
  )
}
