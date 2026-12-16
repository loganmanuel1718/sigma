import fontURL from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import { mac } from './mac'
import { Scene, Texture } from './art'
import { bounds, rotatedBounds, kinds, type Layer, type Project } from './model'

const db = mac
  ? undefined
  : new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('sigma-editor', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('drafts')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result)
    })
// Keep a synchronous recovery copy while the last IndexedDB write is in flight.
// Large embedded images may exceed localStorage quota. IndexedDB is authoritative then.
const recoveryKey = 'sigma-pending'
export async function loadDraft(): Promise<Project | undefined> {
  const pending = localStorage.getItem(recoveryKey)
  if (pending) {
    const recovered = parseProject(pending)
    void saveDraft(recovered).catch(() => {})
    return recovered
  }
  const request = (await db!).transaction('drafts').objectStore('drafts').get('active')
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
export async function saveDraft(project: Project) {
  let pending: string | undefined
  try {
    pending = JSON.stringify(project)
    localStorage.setItem(recoveryKey, pending)
  } catch {
    pending = undefined
    localStorage.removeItem(recoveryKey)
  }
  const tx = (await db!).transaction('drafts', 'readwrite')
  tx.objectStore('drafts').put(project, 'active')
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      if (pending && localStorage.getItem(recoveryKey) === pending) localStorage.removeItem(recoveryKey)
      resolve()
    }
    tx.onabort = () => reject(tx.error)
  })
}
export async function download(blob: Blob, name: string) {
  if (mac) {
    const data = (await dataURL(blob)).split(',')[1]
    return (await mac.postMessage({ action: 'export', data, name })) === 'saved'
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name.replace(/[\\/:*?"<>|]/g, '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  return true
}
export const saveProject = (p: Project) =>
  download(new Blob([JSON.stringify(p)], { type: 'application/json' }), p.name + '.sigma')
const validColor = (v: unknown) => v === 'none' || (typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v))
export function parseProject(json: string): Project {
  const d = JSON.parse(json)
  function check(ok: unknown) {
    if (!ok) throw Error('This file is not a valid Sigma project.')
  }
  check(d.version === 1 && typeof d.name === 'string' && Array.isArray(d.pages) && d.pages.length)
  const ids = new Set()
  for (const page of (d as Project).pages) {
    check(
      typeof page.name === 'string' &&
        Array.isArray(page.layers) &&
        Array.isArray(page.notes) &&
        validColor(page.background),
    )
    const parents = new Map(page.layers.map((n) => [n.id, n.parent]))
    for (const n of [page, ...page.layers, ...page.notes]) {
      check(typeof n.id === 'string' && /^s[0-9a-f]{32}$/.test(n.id) && !ids.has(n.id))
      ids.add(n.id)
    }
    for (const n of page.notes) check(typeof n.body === 'string' && [n.x, n.y].every(Number.isFinite))
    for (const n of page.layers) {
      check(
        kinds.includes(n.kind) &&
          typeof n.name === 'string' &&
          [n.x, n.y, n.w, n.h].every(Number.isFinite) &&
          n.w > 0 &&
          n.h > 0,
      )
      check(validColor(n.fill) && (n.stroke === undefined || validColor(n.stroke)))
      check(
        !n.src ||
          (typeof n.src === 'string' && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/.test(n.src)),
      )
      check(n.text === undefined || typeof n.text === 'string')
      check(
        n.points === undefined ||
          (Array.isArray(n.points) &&
            n.points.length >= 2 &&
            n.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))),
      )
      let parent = n.parent
      for (let i = 0; parent !== undefined; i++) {
        check(i < 100 && parents.has(parent))
        parent = parents.get(parent)
      }
    }
  }
  return d
}
export function dataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
export async function shareURL(d: Project) {
  const compressed = await new Response(
    new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip')),
  ).blob()
  if (compressed.size > 48000) throw Error('Too large for a link. Download the project to share it.')
  return location.href.split('#')[0] + '#snapshot=' + (await dataURL(compressed)).split(',')[1]
}
export async function snapshot() {
  const compressed = Uint8Array.from(atob(location.hash.slice(10)), (c) => c.charCodeAt(0))
  return parseProject(
    await new Response(
      new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).text(),
  )
}

export async function exportArt(
  layers: Layer[],
  all: Layer[],
  list: Layer[],
  format: string,
  scale: number,
  name: string,
) {
  const visible = list.filter((n) => !n.hidden)
  if (!visible.length) throw Error('Choose a visible layer to export.')
  const b = bounds(
    visible.map((n) => {
      const box = rotatedBounds(n)
      const pad =
        (n.stroke ? (n.weight ?? 1) / 2 : 0) + (n.kind === 'arrow' ? 7 : 0) + (n.shadow ? 18 : 0)
      return { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 }
    }),
  )
  const w = Math.ceil(b.w * scale),
    h = Math.ceil(b.h * scale)
  const font = await dataURL(await (await fetch(fontURL)).blob())
  const { renderToStaticMarkup } = await import('react-dom/server')
  const markup = renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={w}
      height={h}
      viewBox={[b.x, b.y, b.w, b.h].join(' ')}
    >
      <style>
        {'@font-face{font-family:"Inter Variable";src:url(' +
          font +
          ') format("woff2");font-weight:100 900}'}
      </style>
      {all.some((n) => n.grain) && <Texture prefix="ex" />}
      <Scene {...{ layers, all, list, prefix: 'ex' }} />
    </svg>,
  )
  const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' })
  if (format === 'SVG') {
    return download(blob, name + '.svg')
  }
  if (w * h > 50000000 || w > 16384 || h > 16384) throw Error('Choose a smaller export scale.')
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')!
    if (format === 'JPG') {
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.drawImage(img, 0, 0)
    const out = await new Promise<Blob | null>((resolve) =>
      c.toBlob(resolve, format === 'PNG' ? 'image/png' : 'image/jpeg', 0.95),
    )
    if (!out) throw Error('Unable to encode image.')
    return download(out, name + '.' + format.toLowerCase())
  } finally {
    URL.revokeObjectURL(url)
  }
}
