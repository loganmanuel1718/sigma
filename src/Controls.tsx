import { mac } from './mac'
import { useEffect, useState, type ReactNode } from 'react'
import {
  Asterisk,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Circle,
  Component,
  Diamond,
  Eye,
  EyeOff,
  Globe,
  Group,
  Hand,
  Hash,
  Image,
  Layers,
  Lock,
  MessageCircle,
  Minus,
  MousePointer2,
  MoveUpRight,
  PanelLeft,
  PanelRight,
  PenTool,
  Pencil,
  Play,
  Plus,
  Redo2,
  ScanBarcode,
  Search,
  Slash,
  Square,
  Star,
  Triangle,
  Type,
  Undo2,
  Unlock,
  X,
  Orbit,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import { childrenOf, subtree, type Layer, type Tool } from './model'
import type { Editor } from './editor'

export function Button({
  icon: Icon,
  title,
  onClick,
  children,
  active = false,
  disabled = false,
  className = '',
}: {
  icon?: LucideIcon
  title: string
  onClick: (ev: React.MouseEvent<HTMLButtonElement>) => void
  children?: ReactNode
  active?: boolean
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={'icon-btn ' + (active ? 'active ' : '') + className}
    >
      {Icon && <Icon />}
      {children}
    </button>
  )
}
export function openMenu(e: Editor, name: string, up = false) {
  return (ev: React.MouseEvent<HTMLButtonElement>) => {
    const b = ev.currentTarget.getBoundingClientRect()
    e.menu(e.popup?.name === name ? undefined : { name, x: b.left, y: up ? b.top - 14 : b.bottom + 7 })
  }
}
export const icons: Record<Tool, LucideIcon> = {
  select: MousePointer2,
  hand: Hand,
  text: Type,
  group: Group,
  rect: Square,
  ellipse: Circle,
  frame: Hash,
  path: PenTool,
  pencil: Pencil,
  comment: MessageCircle,
  image: Image,
  arrow: MoveUpRight,
  line: Slash,
  star: Star,
  polygon: Triangle,
  orbit: Orbit,
  burst: Asterisk,
  wave: Waves,
  barcode: ScanBarcode,
  globe: Globe,
  instance: Diamond,
}
export const labels: Partial<Record<Tool, string>> = {
  select: 'Move',
  hand: 'Hand',
  text: 'Text',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  frame: 'Frame',
  path: 'Pen',
  pencil: 'Pencil',
  comment: 'Comment',
  image: 'Place image',
  arrow: 'Arrow',
  line: 'Line',
  star: 'Star',
  polygon: 'Triangle',
}
export const shortcuts: Partial<Record<Tool, string>> = {
  select: 'V',
  hand: 'H',
  text: 'T',
  rect: 'R',
  ellipse: 'O',
  frame: 'F',
  path: 'P',
  pencil: '⇧ P',
  comment: 'C',
  image: '',
  arrow: '⇧ L',
  line: 'L',
}
export const shapes: Tool[] = ['rect', 'ellipse', 'line', 'arrow', 'polygon', 'star']
export const pens: Tool[] = ['path', 'pencil']
export function Header({ e }: { e: Editor }) {
  const [renaming, rename] = useState(false)
  return (
    <header>
      <div className="bar-left">
        <Button className="brand" title="Sigma menu" onClick={openMenu(e, 'main')}>
          <img src="./sigma.svg" />
          <ChevronDown />
        </Button>
        <span className="separator" />
        <Button
          icon={PanelLeft}
          title="Toggle layers"
          onClick={() => e.setSide(e.side === 'left' ? '' : 'left')}
        />
        <span className="history">
          <Button title="Undo  ⌘ Z" icon={Undo2} disabled={!e.canUndo} onClick={() => e.run('undo')} />
          <Button title="Redo  ⇧ ⌘ Z" icon={Redo2} disabled={!e.canRedo} onClick={() => e.run('redo')} />
        </span>
      </div>
      <div className="project-name">
        {!mac && (
          <>
            <span className="crumb">{e.shared ? 'Snapshot' : 'Drafts'}</span>
            <span className="slash">/</span>
          </>
        )}
        {renaming ? (
          <input
            autoFocus
            aria-label="Project name"
            defaultValue={e.project.name}
            onFocus={(ev) => ev.target.select()}
            onBlur={(ev) => {
              const name = ev.target.value.trim()
              if (name && name !== e.project.name) e.update({ ...e.project, name })
              rename(false)
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter') ev.currentTarget.blur()
              if (ev.key === 'Escape') rename(false)
            }}
          />
        ) : (
          <button
            className="project-title"
            title={'Rename project · ' + e.status}
            onClick={() => rename(true)}
          >
            {e.project.name}
          </button>
        )}
        <Button title="File options" className="mini" icon={ChevronDown} onClick={openMenu(e, 'file')} />
      </div>
      <div className="bar-right">
        <button className="avatar" title="Your profile" onClick={() => e.dialog('profile')}>
          {e.profile.slice(0, 1).toUpperCase()}
        </button>
        <span className="separator" />
        <Button icon={Play} title="Present  ⌘ Enter" onClick={() => e.run('play')} />
        <button className="primary share" onClick={() => e.dialog('share')}>
          Share
        </button>
        <Button
          icon={PanelRight}
          title="Toggle inspector"
          className="mobile-inspector"
          onClick={() => e.setSide(e.side === 'right' ? '' : 'right')}
        />
      </div>
    </header>
  )
}
export function Toolbar({ e }: { e: Editor }) {
  const [shape, setShape] = useState<Tool>('rect'),
    [pen, setPen] = useState<Tool>('path')
  useEffect(() => {
    if (shapes.includes(e.tool)) setShape(e.tool)
    if (pens.includes(e.tool)) setPen(e.tool)
  }, [e.tool])
  function tool(t: Tool, menu?: string) {
    const hint = labels[t]! + (shortcuts[t] ? '   ' + shortcuts[t] : '')
    return (
      <div className="tool-pair">
        <Button
          title={hint}
          active={e.tool === t}
          icon={icons[t]}
          onClick={() => (t === 'image' ? e.run('image') : e.choose(t))}
          className={'tool ' + t}
        />
        {menu && (
          <Button
            title={menu === 'shapes' ? 'Shape tools' : 'Drawing tools'}
            className="arrow"
            icon={ChevronDown}
            onClick={openMenu(e, menu, true)}
          />
        )}
      </div>
    )
  }
  return (
    <div className="tools panel">
      {tool('select')}
      <span className="separator" />
      {tool('frame')}
      {tool(shape, 'shapes')}
      {tool(pen, 'pens')}
      {tool('text')}
      {tool('image')}
      <span className="separator" />
      {tool('hand')}
      {tool('comment')}
    </div>
  )
}
function Rename({ name, done }: { name: string; done: (newName: string) => void }) {
  return (
    <input
      autoFocus
      defaultValue={name}
      onFocus={(ev) => ev.target.select()}
      onClick={(ev) => ev.stopPropagation()}
      onBlur={(ev) => done(ev.target.value.trim() || name)}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') ev.currentTarget.blur()
        if (ev.key === 'Escape') done(name)
      }}
    />
  )
}
export function LayersPanel({ e }: { e: Editor }) {
  const { page, ls, ids, collapsed, collapse } = e
  const [assets, tab] = useState(false),
    [search, query] = useState<string | null>(null),
    [hidePages, hide] = useState(false),
    [renaming, rename] = useState('')
  const [drop, setDrop] = useState('')
  const components = e.all.filter((n) => n.component)
  const colors = [...new Set(e.all.map((n) => n.fill).filter((c) => c !== 'none'))]
  const matches = (n: Layer) => !search || n.name.toLowerCase().includes(search.toLowerCase())
  function row(n: Layer, depth = 0): ReactNode {
    const children = childrenOf(ls, n.id).reverse(),
      closed = collapsed.includes(n.id),
      Icon = n.component ? Component : icons[n.kind] || Box
    const active = ids.includes(n.id)
    return (
      <div key={n.id}>
        <div
          data-row={n.name}
          className={
            'layer-row ' +
            (active ? 'chosen ' : '') +
            (n.hidden ? 'muted ' : '') +
            (n.component || n.source ? 'violet ' : '') +
            (drop === n.id ? 'drop' : '')
          }
          style={{ paddingLeft: depth * 17 + 2 }}
          draggable={!renaming && !n.locked}
          onDragStart={(ev) => ev.dataTransfer.setData('layer', n.id)}
          onDragOver={(ev) => {
            ev.preventDefault()
            setDrop(n.id)
          }}
          onDragLeave={() => setDrop('')}
          onDragEnd={() => setDrop('')}
          onDrop={(ev) => {
            ev.preventDefault()
            setDrop('')
            const id = ev.dataTransfer.getData('layer')
            if (!id || subtree(ls, [id]).includes(n) || n.locked) return
            e.change((p) => {
              const l = p.layers.splice(
                p.layers.findIndex((a) => a.id === id),
                1,
              )[0]
              const into = ['group', 'frame'].includes(n.kind) && ev.clientX > 70
              l.parent = into ? n.id : n.parent
              p.layers.splice(p.layers.findIndex((a) => a.id === n.id) + 1, 0, l)
            })
          }}
          onMouseEnter={() => e.setHover(n.id)}
          onMouseLeave={() => e.setHover('')}
          onClick={(ev) => {
            e.select(ev.shiftKey ? (active ? ids.filter((i) => i !== n.id) : [...ids, n.id]) : [n.id])
            e.choose('select')
          }}
          onContextMenu={(ev) => {
            ev.preventDefault()
            if (!active) e.select([n.id])
            e.menu({ name: 'layer', x: ev.clientX, y: ev.clientY })
          }}
        >
          {children.length > 0 ? (
            <Button
              icon={closed ? ChevronRight : ChevronDown}
              className="expander"
              title={closed ? 'Expand' : 'Collapse'}
              onClick={(ev) => {
                ev.stopPropagation()
                collapse(closed ? collapsed.filter((i) => i !== n.id) : [...collapsed, n.id])
              }}
            />
          ) : (
            <span className="expander" />
          )}
          <Icon className="layer-icon" />
          {renaming === n.id ? (
            <Rename
              name={n.name}
              done={(name) => {
                if (name !== n.name) e.patch({ name }, [n.id])
                rename('')
              }}
            />
          ) : (
            <span
              className={'layer-text ' + (n.kind === 'frame' ? 'strong' : '')}
              onDoubleClick={() => rename(n.id)}
            >
              {n.name}
            </span>
          )}
          <Button
            className={n.locked ? 'reveal' : 'ghost'}
            icon={n.locked ? Lock : Unlock}
            title={n.locked ? 'Unlock' : 'Lock'}
            onClick={(ev) => {
              ev.stopPropagation()
              e.patch({ locked: !n.locked }, [n.id])
            }}
          />
          <Button
            className={n.hidden ? 'reveal' : 'ghost'}
            icon={n.hidden ? EyeOff : Eye}
            title={n.hidden ? 'Show' : 'Hide'}
            onClick={(ev) => {
              ev.stopPropagation()
              e.patch({ hidden: !n.hidden }, [n.id])
            }}
          />
        </div>
        {!closed && !search && children.map((k) => row(k, depth + 1))}
      </div>
    )
  }
  return (
    <aside className="left-panel">
      <div className="tabs">
        <button className={!assets ? 'current' : ''} onClick={() => tab(false)}>
          Layers
        </button>
        <button className={assets ? 'current' : ''} onClick={() => tab(true)}>
          Assets
        </button>
        <Button
          className="push"
          title="Search"
          icon={search === null ? Search : X}
          onClick={() => query(search === null ? '' : null)}
        />
      </div>
      {search !== null && (
        <input
          className="filter"
          autoFocus
          placeholder={assets ? 'Find components' : 'Find layers'}
          value={search}
          onChange={(ev) => query(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Escape') query(null)
          }}
        />
      )}
      {assets ? (
        <div className="scroll">
          <section>
            <h3>Local components</h3>
            {components.filter(matches).map((n) => (
              <button
                key={n.id}
                className="asset"
                draggable
                onDragStart={(ev) => ev.dataTransfer.setData('sigma', n.id)}
                onClick={() => e.instance(n)}
              >
                <Component size={16} />
                {n.name}
                <Plus size={15} />
              </button>
            ))}
            <p className="hint">Drag a component onto the canvas or click to insert an instance.</p>
            <button
              className="secondary full"
              disabled={!e.editable.length}
              onClick={() => e.run('component')}
            >
              {e.node?.component ? 'Remove component' : 'Create component'}
            </button>
          </section>
          <section>
            <h3>Document colors</h3>
            <div className="swatches">
              {colors.map((c) => (
                <button
                  key={c}
                  title={'Apply ' + c}
                  style={{ background: c }}
                  onClick={() =>
                    e.editable.length
                      ? e.patch({ fill: c })
                      : e.notify('Select a layer to apply a color')
                  }
                />
              ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          {!search && (
            <section className="pages">
              <h3>
                <button className="section-name" onClick={() => hide(!hidePages)}>
                  Pages {hidePages ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                </button>
                <Button icon={Plus} title="New page" onClick={e.addPage} />
              </h3>
              {!hidePages &&
                e.project.pages.map((p) => (
                  <div
                    key={p.id}
                    className={'page-row ' + (p === page ? 'selected' : '')}
                    onClick={() => {
                      if (p !== page) e.pageTo(p.id)
                    }}
                    onDoubleClick={() => rename(p.id)}
                  >
                    {p === page ? <Check size={15} /> : <span style={{ width: 15 }} />}
                    {renaming === p.id ? (
                      <Rename
                        name={p.name}
                        done={(name) => {
                          if (name !== p.name)
                            e.update({
                              ...e.project,
                              pages: e.project.pages.map((a) => (a === p ? { ...a, name } : a)),
                            })
                          rename('')
                        }}
                      />
                    ) : (
                      <span className="layer-text">{p.name}</span>
                    )}
                    {p === page && e.project.pages.length > 1 && (
                      <Button
                        icon={Minus}
                        title="Delete page"
                        className="ghost"
                        onClick={() => e.dialog('pageDelete')}
                      />
                    )}
                  </div>
                ))}
            </section>
          )}
          <section className="layer-tree scroll">
            <h3>
              Layers
              <Button
                title="Collapse or expand all"
                icon={ChevronsDownUp}
                onClick={() => collapse(collapsed.length ? [] : ls.map((l) => l.id))}
              />
            </h3>
            {(search ? ls.filter(matches) : childrenOf(ls)).map((n) => row(n))}
            {!ls.length && (
              <div className="empty">
                <Layers />
                <p>Draw a frame or place a shape to start.</p>
              </div>
            )}
          </section>
        </>
      )}
    </aside>
  )
}
