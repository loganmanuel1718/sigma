import { useEffect, useState, type ReactNode } from 'react'
import {
  AlignCenter,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignCenterHorizontal,
  AlignCenterVertical,
  Blend,
  ChevronDown,
  Component,
  Ellipsis,
  FlipHorizontal2,
  FlipVertical2,
  Link2,
  Lock,
  Minus,
  Plus,
  RotateCw,
  SlidersHorizontal,
  Squircle,
  Unlink2,
  Unlock,
  type LucideIcon,
} from 'lucide-react'
import { Button, labels, openMenu } from './Controls'
import type { Editor } from './editor'
import { clamp, type Layer } from './model'

function Field({
  value,
  label,
  icon: Icon,
  title,
  suffix = '',
  min = -100000,
  max = 100000,
  change,
}: {
  value: number
  label?: string
  icon?: LucideIcon
  title: string
  suffix?: string
  min?: number
  max?: number
  change: (n: number) => void
}) {
  const [temp, set] = useState<string>()
  const apply = (num: number) => {
    if (Number.isFinite(num) && num !== value) change(clamp(num, min, max))
  }
  return (
    <label className="field" title={title}>
      {Icon ? <Icon /> : label && <span>{label}</span>}
      <input
        aria-label={title}
        value={temp ?? Math.round(value * 100) / 100}
        inputMode="decimal"
        onFocus={(ev) => ev.target.select()}
        onChange={(ev) => set(ev.target.value)}
        onBlur={() => {
          if (temp?.trim()) apply(Number(temp))
          set(undefined)
        }}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') ev.currentTarget.blur()
          if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
            ev.preventDefault()
            apply(Number(temp ?? value) + (ev.key === 'ArrowUp' ? 1 : -1) * (ev.shiftKey ? 10 : 1))
            set(undefined)
          }
          if (ev.key === 'Escape') set(undefined)
        }}
      />
      {suffix && <span>{suffix}</span>}
    </label>
  )
}
function Color({ color, change, title }: { color: string; change: (v: string) => void; title: string }) {
  const [temp, set] = useState(color)
  useEffect(() => set(color), [color])
  return (
    <div className="color field">
      <label className="chip" style={{ backgroundColor: temp }}>
        <input
          type="color"
          aria-label={title + ' color'}
          value={color}
          onChange={(ev) => change(ev.target.value.toUpperCase())}
        />
      </label>
      <input
        aria-label={title + ' hex'}
        value={temp.replace('#', '')}
        onFocus={(ev) => ev.target.select()}
        onChange={(ev) => set('#' + ev.target.value.replace('#', '').toUpperCase())}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') ev.currentTarget.blur()
        }}
        onBlur={() => {
          const full = /^#[a-f\d]{3}$/i.test(temp)
            ? '#' + [...temp.slice(1)].map((c) => c + c).join('')
            : temp
          if (/^#[a-f\d]{6}$/i.test(full) && full !== color) change(full)
          else set(color)
        }}
      />
    </div>
  )
}
export function Export({ e }: { e: Editor }) {
  return (
    <div className="export-data">
      <div className="row">
        <select
          aria-label="Export scale"
          value={e.scale}
          onChange={(ev) => e.setScale(Number(ev.target.value))}
        >
          {[0.5, 1, 2, 3, 4].map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
        <select
          aria-label="Export format"
          value={e.format}
          onChange={(ev) => e.setFormat(ev.target.value)}
        >
          {['PNG', 'JPG', 'SVG'].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      <button className="primary full" onClick={() => e.run('download')}>
        Export {e.node?.name || (e.ids.length ? 'selection' : 'page')}
      </button>
    </div>
  )
}
const alignments: [LucideIcon, string, 'x' | 'y', number][] = [
  [AlignStartVertical, 'left', 'x', 0],
  [AlignCenterVertical, 'horizontal centers', 'x', 0.5],
  [AlignEndVertical, 'right', 'x', 1],
  [AlignStartHorizontal, 'top', 'y', 0],
  [AlignCenterHorizontal, 'vertical centers', 'y', 0.5],
  [AlignEndHorizontal, 'bottom', 'y', 1],
]
function Title({
  children,
  action,
  minus = false,
}: {
  children: ReactNode
  action: () => void
  minus?: boolean
}) {
  return (
    <h3 className="clickable" onClick={action}>
      {children}
      {minus ? <Minus size={16} /> : <Plus size={16} />}
    </h3>
  )
}
function TextOptions({ e, n }: { e: Editor; n: Layer }) {
  return (
    <section>
      <h3>Typography</h3>
      <select
        className="full"
        aria-label="Font"
        value={n.family || 'Inter'}
        onChange={(ev) => e.patch({ family: ev.target.value })}
      >
        {['Inter', 'Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Impact'].map(
          (s) => (
            <option key={s}>{s}</option>
          ),
        )}
      </select>
      <div className="row">
        <select
          value={n.bold || 400}
          aria-label="Font weight"
          onChange={(ev) => e.patch({ bold: Number(ev.target.value) })}
        >
          {n.bold === 590 && <option value="590">Medium+</option>}
          {['Light', 'Regular', 'Medium', 'Semibold', 'Bold', 'Extra bold', 'Black'].map((s, i) => (
            <option key={s} value={(i + 3) * 100}>
              {s}
            </option>
          ))}
        </select>
        <Field
          title="Font size"
          value={n.size || 24}
          min={1}
          change={(size) => e.patch({ size, h: size * 1.18 * (n.text || '').split('\n').length })}
        />
      </div>
      <div className="row">
        <Field
          title="Letter spacing"
          value={n.tracking ?? 0}
          label="AV"
          change={(tracking) => e.patch({ tracking })}
        />
        {[AlignLeft, AlignCenter, AlignRight].map((I, i) => (
          <Button
            key={i}
            icon={I}
            active={(n.align || 'start') === ['start', 'middle', 'end'][i]}
            title={['Left', 'Center', 'Right'][i]}
            onClick={() => e.patch({ align: (['start', 'middle', 'end'] as const)[i] })}
          />
        ))}
      </div>
      <textarea
        aria-label="Text content"
        className="content"
        key={n.id + n.text}
        defaultValue={n.text}
        onBlur={(ev) => {
          if (ev.target.value && n.text !== ev.target.value)
            e.patch({ text: ev.target.value, name: ev.target.value.slice(0, 28) })
        }}
      />
    </section>
  )
}
export function Inspector({ e }: { e: Editor }) {
  const { page, node: n, selected, box, patch, proto } = e
  const [exp, toggle] = useState(false)
  const p = n?.parent ? e.get(n.parent) : undefined
  const fill = selected[0]?.fill,
    stroke = selected[0]?.stroke,
    locked = n && !e.canEdit(n)
  const layout = n?.kind === 'frame' || n?.kind === 'group'
  const kind = n?.component
    ? 'Component'
    : n
      ? (labels[n.kind] ??
        (n.kind === 'group' ? 'Group' : n.kind === 'instance' ? 'Instance' : 'Vector'))
      : selected.length + ' layers'
  return (
    <aside className="inspector">
      <div className="tabs">
        <button className={!proto ? 'current' : ''} onClick={() => e.prototype(false)}>
          Design
        </button>
        <button className={proto ? 'current' : ''} onClick={() => e.prototype(true)}>
          Prototype
        </button>
        <Button title="Zoom" className="push zoom" onClick={openMenu(e, 'zoom')}>
          {Math.round(e.camera.z * 100)}% <ChevronDown />
        </Button>
      </div>
      <div className="scroll" key={e.ids.join('-') + proto}>
        {proto ? (
          <section>
            <h3>Interactions</h3>
            {n ? (
              <>
                <label className="sub">On click, navigate to</label>
                <select
                  aria-label="Prototype target"
                  value={n.target || ''}
                  className="full"
                  onChange={(ev) => patch({ target: ev.target.value || undefined })}
                >
                  <option value="">None</option>
                  {e.frames
                    .filter((f) => f !== n)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              </>
            ) : (
              <p className="hint">Select a layer to link it to a frame.</p>
            )}
            <button className="primary full" onClick={() => e.run('play')}>
              Present prototype
            </button>
          </section>
        ) : (
          <>
            {selected.length ? (
              <>
                <section className="selected-type">
                  <h3>
                    <button className="section-name" onClick={openMenu(e, 'layer')}>
                      {kind} <ChevronDown size={14} />
                    </button>
                    <span className="row-actions">
                      <Button
                        title={n?.component ? 'Remove component' : 'Create component'}
                        icon={Component}
                        active={!!n?.component}
                        onClick={() => e.run('component')}
                      />
                      <Button
                        title={locked ? 'Unlock' : 'Lock'}
                        icon={locked ? Lock : Unlock}
                        onClick={() => e.run('lock')}
                      />
                      <Button title="Layer options" icon={Ellipsis} onClick={openMenu(e, 'layer')} />
                    </span>
                  </h3>
                </section>
                <fieldset disabled={!!locked}>
                  <section>
                    <h3>
                      Position
                      <Button
                        title="Arrange"
                        icon={SlidersHorizontal}
                        onClick={openMenu(e, 'arrange')}
                      />
                    </h3>
                    <div className="alignments">
                      {alignments.map(([Icon, title, axis, v], i) => (
                        <Button
                          key={title}
                          className={i === 3 ? 'split' : ''}
                          title={'Align ' + title}
                          icon={Icon}
                          onClick={() => e.align(axis, v)}
                        />
                      ))}
                    </div>
                    <div className="row">
                      <Field
                        label="X"
                        title="X position"
                        value={box.x - (p?.x || 0)}
                        change={(x) => e.dimensions({ x: x + (p?.x || 0) })}
                      />
                      <Field
                        label="Y"
                        title="Y position"
                        value={box.y - (p?.y || 0)}
                        change={(y) => e.dimensions({ y: y + (p?.y || 0) })}
                      />
                    </div>
                    <div className="row">
                      <Field
                        icon={RotateCw}
                        title="Rotation"
                        suffix="°"
                        value={n?.angle || 0}
                        change={(angle) => patch({ angle })}
                      />
                      <div className="flex-icons">
                        <Button
                          title="Rotate 90°"
                          icon={RotateCw}
                          onClick={() => patch({ angle: ((n?.angle || 0) + 90) % 360 })}
                        />
                        <Button
                          title="Flip horizontal"
                          icon={FlipHorizontal2}
                          onClick={() => patch({ flipX: !n?.flipX })}
                        />
                        <Button
                          title="Flip vertical"
                          icon={FlipVertical2}
                          onClick={() => patch({ flipY: !n?.flipY })}
                        />
                      </div>
                    </div>
                  </section>
                  <section>
                    <h3>
                      Layout
                      {(layout || selected.length > 1) && (
                        <Button
                          icon={n?.flow ? Minus : Plus}
                          title={n?.flow ? 'Remove auto layout' : 'Add auto layout'}
                          onClick={() => e.run('layout')}
                        />
                      )}
                    </h3>
                    <div className="row">
                      <Field
                        label="W"
                        title="Width"
                        min={1}
                        value={box.w}
                        change={(w) => e.dimensions({ w })}
                      />
                      <Field
                        label="H"
                        title="Height"
                        min={1}
                        value={box.h}
                        change={(h) => e.dimensions({ h })}
                      />
                      <Button
                        title="Constrain proportions"
                        icon={e.ratio ? Link2 : Unlink2}
                        active={e.ratio}
                        onClick={() => e.setRatio(!e.ratio)}
                      />
                    </div>
                    {n?.flow && (
                      <>
                        <select
                          className="full"
                          value={n.flow}
                          aria-label="Flow"
                          onChange={(ev) => patch({ flow: ev.target.value as Layer['flow'] })}
                        >
                          <option value="row">Horizontal flow</option>
                          <option value="column">Vertical flow</option>
                        </select>
                        <div className="row">
                          <Field
                            label="Gap"
                            title="Gap"
                            value={n.gap ?? 12}
                            change={(gap) => patch({ gap })}
                          />
                          <Field
                            label="Pad"
                            title="Padding"
                            value={n.padding ?? 16}
                            min={0}
                            change={(padding) => patch({ padding })}
                          />
                        </div>
                      </>
                    )}
                    {n?.kind === 'frame' && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={!!n.clip}
                          onChange={() => patch({ clip: !n.clip })}
                        />
                        Clip content
                      </label>
                    )}
                  </section>
                  {n?.kind === 'text' && <TextOptions e={e} n={n} />}
                  <section>
                    <h3>Appearance</h3>
                    <div className="row">
                      <Field
                        icon={Blend}
                        title="Opacity"
                        value={selected[0].opacity ?? 100}
                        suffix="%"
                        min={0}
                        max={100}
                        change={(opacity) => patch({ opacity })}
                      />
                      <Field
                        icon={Squircle}
                        title="Corner radius"
                        min={0}
                        value={n?.radius || 0}
                        change={(radius) => patch({ radius })}
                      />
                    </div>
                  </section>
                  {n?.kind !== 'image' && n?.kind !== 'group' && n?.kind !== 'instance' && (
                    <>
                      <section>
                        <h3>
                          Fill
                          <Button
                            title={fill === 'none' ? 'Add fill' : 'Choose fill'}
                            icon={Plus}
                            onClick={() =>
                              fill === 'none'
                                ? patch({ fill: '#D1D5DD' })
                                : document
                                    .querySelector<HTMLInputElement>('[aria-label="Fill color"]')
                                    ?.click()
                            }
                          />
                        </h3>
                        {fill !== 'none' && (
                          <div className="row paint">
                            <Color title="Fill" color={fill} change={(fill) => patch({ fill })} />
                            <Field
                              title="Fill opacity"
                              suffix="%"
                              value={selected[0].fillOpacity ?? 100}
                              change={(fillOpacity) => patch({ fillOpacity })}
                              min={0}
                              max={100}
                            />
                            <Button
                              title="Remove fill"
                              icon={Minus}
                              onClick={() => patch({ fill: 'none' })}
                            />
                          </div>
                        )}
                      </section>
                      <section>
                        <Title
                          action={() => patch({ stroke: stroke ? undefined : '#141414' })}
                          minus={!!stroke}
                        >
                          Stroke
                        </Title>
                        {stroke && (
                          <div className="row">
                            <Color
                              title="Stroke"
                              color={stroke}
                              change={(stroke) => patch({ stroke })}
                            />
                            <Field
                              title="Stroke weight"
                              value={n?.weight ?? 1}
                              min={0}
                              change={(weight) => patch({ weight })}
                            />
                          </div>
                        )}
                      </section>
                    </>
                  )}
                  <section>
                    <Title
                      action={() => patch({ shadow: !selected[0].shadow })}
                      minus={!!selected[0].shadow}
                    >
                      Effects
                    </Title>
                    {selected[0].shadow && <div className="hint">Drop shadow</div>}
                    {n?.kind === 'frame' && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={!!n.grain}
                          onChange={() => patch({ grain: !n.grain })}
                        />
                        Paper grain
                      </label>
                    )}
                  </section>
                </fieldset>
              </>
            ) : (
              <>
                <section>
                  <h3>Page</h3>
                  <Color
                    title="Page"
                    color={page.background}
                    change={(color) =>
                      e.change((p) => {
                        p.background = color
                      })
                    }
                  />
                  <label className="check">
                    <input type="checkbox" checked={e.grid} onChange={() => e.run('grid')} />
                    Dot grid
                  </label>
                </section>
                <section>
                  <h3>Document colors</h3>
                  <div className="swatches">
                    {[...new Set(e.ls.map((n) => n.fill).filter((c) => c !== 'none'))].map((c) => (
                      <button
                        key={c}
                        style={{ background: c }}
                        title={'Copy ' + c}
                        onClick={() => {
                          void navigator.clipboard.writeText(c)
                          e.notify('Copied ' + c)
                        }}
                      />
                    ))}
                  </div>
                </section>
              </>
            )}
            <section>
              <Title action={() => toggle(!exp)} minus={exp}>
                Export
              </Title>
              {exp && <Export e={e} />}
            </section>
          </>
        )}
      </div>
    </aside>
  )
}
