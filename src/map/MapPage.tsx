// The atlas map: the real Mars (MOLA relief, IAU names: scientific) under the places of the novels as this site
// places them (illustrative), each layer labelled and switchable. Coordinates are IAU planetocentric, east-positive
// longitude; the readout also gives Barsoomian coordinates (karads east of the meridian of Horz) for the site's
// choice of that meridian.
import { useEffect, useMemo, useRef, useState } from 'react'
import { fitZoom, matchZoom, normalizeCamera, registerProjection, visiblePointProjector, invertPoint, type Camera, type ProjectionId } from '@dajiaohuang/orbcraft'
import { mapPath, prepareMapCanvas, placeMapLabels } from '@dajiaohuang/orbcraft/view'
import { defaultGestures, doubleTapZoom, mapCameras, mountCameraView, tapPick, type CameraViewFrame } from '@dajiaohuang/orbcraft/view/interact'
import { drawRegions } from '@dajiaohuang/orbcraft/overlays'
import { pathPicker, pickFirst, pointPicker, type Picker } from '@dajiaohuang/orbcraft/overlays/pick'
import { graticule } from '@dajiaohuang/orbcraft/guides'
import type { Region, RegionLayer } from '@dajiaohuang/orbcraft/content'
import { t, tr, useLang, type Lang } from '../i18n'
import { navigate } from '../nav'
import { A } from '../shell'
import { loadIndex } from '../content/data'
import type { AtlasIndex, IndexEntry } from '../content/types'
import { elevationAt, loadRelief, paintRelief, paintReliefSliced, type Relief } from './terrain'
import { loadRegions } from './regions'

type Layers = { relief: boolean; iau: boolean; authored: boolean; regions: boolean; horz: boolean; grid: boolean }
const PROJECTIONS: { id: ProjectionId; zh: string; en: string }[] = [
  { id: 'orthographic', zh: '球面', en: 'Globe' },
  { id: 'equirectangular', zh: '等距圆柱', en: 'Plate carrée' },
  { id: 'equal-earth', zh: '等面积', en: 'Equal Earth' },
  { id: 'mollweide', zh: '摩尔维德', en: 'Mollweide' },
  { id: 'azimuthal-equidistant', zh: '极方位', en: 'Polar' },
]
const LAZY: Partial<Record<ProjectionId, () => Promise<{ definition: Parameters<typeof registerProjection>[0] }>>> = {
  mollweide: () => import('@dajiaohuang/orbcraft/projections/mollweide'),
  'azimuthal-equidistant': () => import('@dajiaohuang/orbcraft/projections/azimuthal-equidistant'),
}
const registered = new Set<ProjectionId>(['orthographic', 'equirectangular', 'equal-earth'])
const LIMITS = { min: -1, max: 6 }

const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180
const fmt = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(1)}°${v >= 0 ? pos : neg}`

const COLORS = {
  space: '#0d0a0a', sphere: '#2a1712', grid: 'rgba(255,240,220,0.13)', horz: 'rgba(240,196,90,0.55)',
  canal: 'rgba(110,214,200,0.85)', city: '#f3c560', iau: '#c9e3ff', label: '#fff4e2', halo: 'rgba(20,10,8,0.85)',
}
const REGION_FILL: Record<string, string> = {
  nation: 'rgba(240,190,80,0.20)', horde: 'rgba(130,200,110,0.20)', polar: 'rgba(170,210,255,0.22)', wild: 'rgba(200,120,200,0.16)', marsh: 'rgba(80,190,160,0.22)',
}

interface Drawn { id: string; x: number; y: number; radius: number }
/** Set once the map has drawn relief and places (smoke test, orbcraft-phone-perf --mark map-drawn). */
let drawnMarked = false

export default function MapPage({ focus }: { focus: string | null }) {
  const l = useLang()
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [relief, setRelief] = useState<Relief | null>(null)
  const [regions, setRegions] = useState<RegionLayer | null>(null)
  const [projection, setProjection] = useState<ProjectionId>('orthographic')
  const [layers, setLayers] = useState<Layers>({ relief: true, iau: true, authored: true, regions: true, horz: false, grid: true })
  const [selected, setSelected] = useState<string | null>(focus)
  const [readout, setReadout] = useState<[number, number] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const state = useRef({ camera: { longitude: -60, latitude: 10, zoom: 0.6 } as Camera, projection, layers, index, relief, regions, selected, lang: l, hovered: null as string | null })
  Object.assign(state.current, { projection, layers, index, relief, regions, selected, lang: l })
  const view = useRef<ReturnType<typeof mountCameraView> | null>(null)
  const drawn = useRef<{ points: Drawn[]; regions: { region: Region; path: Path2D }[] }>({ points: [], regions: [] })
  const lastFrame = useRef<CameraViewFrame | null>(null)
  const reliefCache = useRef<{ key: string; bitmap: HTMLCanvasElement } | null>(null)
  const reliefFine = useRef<{ key: string; bitmap: HTMLCanvasElement } | null>(null)
  const reliefJob = useRef<AbortController | null>(null)
  const mapView = view // the relief's frame key below is also called view

  useEffect(() => {
    loadIndex().then(setIndex, e => setError(String(e)))
    loadRelief().then(setRelief, e => setError(String(e)))
    loadRegions().then(setRegions, e => setError(String(e)))
  }, [])

  // Centre on an entry given in the address (?focus=id).
  useEffect(() => {
    if (!index || !focus) return
    const entry = index.entries.find(e => e.id === focus)
    if (entry?.point) {
      const viewport = view.current?.measure().viewport
      const zoom = viewport ? fitZoom(state.current.projection, viewport, 24) + 1 : 1.5
      state.current.camera = normalizeCamera({ longitude: entry.point[0], latitude: entry.point[1], zoom: Math.max(state.current.camera.zoom, zoom) }, state.current.projection, LIMITS)
      view.current?.controller.jumpTo(state.current.camera)
    }
    setSelected(focus)
  }, [index, focus])

  useEffect(() => {
    const el = host.current, cv = canvas.current
    if (!el || !cv) return
    const surface: HTMLCanvasElement = cv
    // Drag, pinch, wheel and keys (Home: the whole globe), a double tap zooms in, a tap picks; a drag flings.
    const home = () => normalizeCamera({ ...state.current.camera, zoom: fitZoom(state.current.projection, v.measure().viewport, 24) }, state.current.projection, LIMITS)
    const v = mountCameraView(el, {
      model: mapCameras(state.current.projection), camera: state.current.camera, limits: LIMITS,
      gestures: [...defaultGestures({ wheel: { settleMs: 140 }, keys: { home, settleMs: 140 } }), doubleTapZoom(), tapPick({ onPick, onHover })],
      render: frame => render(cv, frame),
      onCameraChange: camera => { state.current.camera = camera },
    })
    function onPick(pixel: [number, number]) {
        const id = pick(pixel)
        setSelected(id)
        const url = id ? `/?focus=${encodeURIComponent(id)}` : '/'
        history.replaceState(null, '', url + (location.search.includes('lang=') ? '' : ''))
    }
    function onHover(pixel: [number, number] | null) {
        if (!pixel) { setReadout(null); return }
        const p = lastFrame.current?.projection
        if (!p) return
        const ll = invertPoint(p, state.current.projection, pixel)
        setReadout(ll ? [ll[0], ll[1]] : null)
        const id = pick(pixel)
        if (id !== state.current.hovered) { state.current.hovered = id; v.invalidate() }
        surface.style.cursor = id ? 'pointer' : 'grab'
    }
    view.current = v
    // Start with the whole globe in view, unless an entry asked for a closer look.
    if (!focus) {
      const { viewport } = v.measure()
      state.current.camera = normalizeCamera({ ...state.current.camera, zoom: fitZoom('orthographic', viewport, 24) }, 'orthographic', LIMITS)
      v.controller.jumpTo(state.current.camera)
    }
    return () => { v.dispose(); view.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { view.current?.invalidate() }, [projection, layers, index, relief, regions, selected, l])

  // Places first (within 14 CSS px of their dot), then the realm under the pixel.
  function pick(pixel: [number, number]): string | null {
    const ctx = canvas.current?.getContext('2d')
    const pickers: Picker<Drawn | { region: Region; path: Path2D }>[] = [pointPicker(drawn.current.points)]
    if (ctx) pickers.push(pathPicker(ctx, drawn.current.regions))
    const hit = pickFirst(pickers, pixel, 14)
    if (!hit) return null
    return 'id' in hit.item ? hit.item.id : hit.item.region.ref ?? null
  }

  function render(cv: HTMLCanvasElement, frame: CameraViewFrame) {
    const s = state.current
    lastFrame.current = frame
    const ctx = prepareMapCanvas(cv, frame)
    const { width, height } = frame.viewport
    const proj = frame.projection
    const path = mapPath(frame, ctx)
    ctx.fillStyle = COLORS.space
    ctx.fillRect(0, 0, width, height)
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = COLORS.sphere; ctx.fill()

    // Scientific: MOLA relief. A coarse picture at once (and while the view moves); at rest a full one at CSS
    // resolution (the grid is 0.5°, coarser than a CSS pixel at most zooms), painted in slices, replaces it.
    if (s.layers.relief && s.relief) {
      const c = frame.camera
      const view = `${s.projection}|${c.longitude.toFixed(5)}|${c.latitude.toFixed(5)}|${c.zoom.toFixed(5)}|${width}x${height}`
      ctx.imageSmoothingEnabled = true
      const fine = reliefFine.current
      if (fine && fine.key === view) ctx.drawImage(fine.bitmap, 0, 0, width, height)
      else {
        const w = Math.max(1, Math.round(width * 0.35)), h = Math.max(1, Math.round(height * 0.35))
        let coarse = reliefCache.current
        if (!coarse || coarse.key !== view) {
          const rgba = paintRelief(s.relief, proj, s.projection, frame.viewport, w, h, `${view}|coarse`)
          coarse = reliefCache.current = { key: view, bitmap: toBitmap(coarse?.bitmap, rgba, w, h) }
        }
        ctx.drawImage(coarse.bitmap, 0, 0, width, height)
        reliefJob.current?.abort()
        reliefJob.current = null
        if (!frame.interacting) {
          const job = reliefJob.current = new AbortController()
          const relief = s.relief
          const fw = Math.max(1, Math.round(width)), fh = Math.max(1, Math.round(height))
          void paintReliefSliced(relief, proj, frame.viewport, fw, fh, job.signal).then(rgba => {
            if (!rgba || job.signal.aborted) return
            reliefFine.current = { key: view, bitmap: toBitmap(reliefFine.current?.bitmap, rgba, fw, fh) }
            reliefJob.current = null
            mapView.current?.invalidate()
          })
        }
      }
    }
    if (s.layers.grid) {
      ctx.beginPath()
      for (const line of graticule({ step: [30, 30] })) path(line)
      ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 0.7; ctx.stroke()
    }
    if (s.layers.horz && s.index) {
      const offset = s.index.horzLon
      ctx.beginPath()
      for (const line of graticule({ step: [30, 180] })) {
        if (line.properties.kind !== 'meridian') continue
        path({ ...line, geometry: { type: 'LineString', coordinates: line.geometry.coordinates.map(([x, y]) => [wrap(x! + offset), y!]) } })
      }
      ctx.setLineDash([5, 4]); ctx.strokeStyle = COLORS.horz; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
    }

    const points: Drawn[] = []
    const labels: { id: string; x: number; y: number; width: number; text: string; kind: 'city' | 'iau' }[] = []
    ctx.font = '12px system-ui, sans-serif'
    const project = visiblePointProjector(proj)

    // Illustrative: regions of the novels as this site draws them.
    drawn.current.regions = []
    if (s.layers.authored && s.layers.regions && s.regions) {
      drawn.current.regions = drawRegions(ctx, proj, s.regions, {
        fill: region => REGION_FILL[String(region.attributes?.kind ?? 'nation')] ?? REGION_FILL.nation!,
        stroke: 'rgba(255,220,150,0.55)', strokeWidth: 0.9,
        selected: s.selected ? s.regions.regions.find(r => r.ref === s.selected)?.id ?? null : null,
        hovered: s.hovered ? s.regions.regions.find(r => r.ref === s.hovered)?.id ?? null : null,
      })
    }
    if (s.layers.authored && s.index) {
      ctx.beginPath()
      for (const canal of s.index.canals) path({ type: 'LineString', coordinates: canal.coords })
      ctx.strokeStyle = COLORS.canal; ctx.lineWidth = 1.2; ctx.stroke()
    }

    const visible = (e: IndexEntry) => e.point && ((e.layer === 'authored' && s.layers.authored) || (e.layer === 'science' && s.layers.iau))
    const entries = s.index ? s.index.entries.filter(visible).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9)) : []
    for (const e of entries) {
      const p = project(e.point!)
      if (!p) continue
      const [x, y] = p
      if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue
      const minor = (e.rank ?? 9) >= 3 && frame.camera.zoom < 0.9
      const on = e.id === s.selected || e.id === s.hovered
      if (e.layer === 'authored') {
        const r = on ? 5.5 : 4
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2)
        if (e.basis === 'stated') { ctx.fillStyle = COLORS.city; ctx.fill() }
        else { ctx.fillStyle = 'rgba(20,10,8,0.6)'; ctx.fill(); if (e.basis === 'assumed') ctx.setLineDash([2, 2]); ctx.strokeStyle = COLORS.city; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]) }
        if (on) { ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke() }
        points.push({ id: e.id, x, y, radius: r })
      } else {
        const r = on ? 4 : 2.5
        ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r)
        ctx.strokeStyle = COLORS.iau; ctx.lineWidth = 1.3; ctx.stroke()
        points.push({ id: e.id, x, y, radius: r })
      }
      if (!minor || on) {
        const text = tr(e.name, s.lang)
        labels.push({ id: e.id, x, y, width: ctx.measureText(text).width, text, kind: e.layer === 'authored' ? 'city' : 'iau' })
      }
    }
    drawn.current.points = points
    // Selected and hovered first, then the order of rank.
    labels.sort((a, b) => Number(b.id === s.selected || b.id === s.hovered) - Number(a.id === s.selected || a.id === s.hovered))
    for (const label of placeMapLabels(labels, width, height, { keepOut: [[0, height - 34, 420, height]] })) {
      ctx.font = label.kind === 'city' ? '600 12px system-ui, sans-serif' : 'italic 11.5px system-ui, sans-serif'
      ctx.lineWidth = 3; ctx.strokeStyle = COLORS.halo; ctx.lineJoin = 'round'
      ctx.strokeText(label.text, label.x, label.y + 11)
      ctx.fillStyle = label.kind === 'city' ? COLORS.label : COLORS.iau
      ctx.fillText(label.text, label.x, label.y + 11)
    }
    if (!drawnMarked && s.relief && s.index && (!s.layers.authored || !s.layers.regions || s.regions)) { drawnMarked = true; performance.mark('map-drawn') }
  }

  async function changeProjection(next: ProjectionId) {
    const lazy = LAZY[next]
    if (lazy && !registered.has(next)) { registerProjection((await lazy()).definition); registered.add(next) }
    const c = state.current.camera
    let camera: Camera = { ...c, zoom: matchZoom(projection, next, c) }
    if (next === 'azimuthal-equidistant') camera = { longitude: c.longitude, latitude: c.latitude >= 0 ? 90 : -90, zoom: 0.2 }
    state.current.camera = normalizeCamera(camera, next, LIMITS)
    state.current.projection = next
    view.current?.controller.setModel(mapCameras(next), state.current.camera, LIMITS)
    setProjection(next)
  }

  const sel = useMemo(() => index?.entries.find(e => e.id === selected) ?? null, [index, selected])
  const toggle = (key: keyof Layers) => setLayers(prev => ({ ...prev, [key]: !prev[key] }))

  return (
    <main className="map-page">
      <h1 className="sr-only">{t('赭色图集：伯勒斯火星小说的非官方地图', 'Ochre Atlas: an unofficial map of Burroughs’s Mars novels', l)}</h1>
      <div className="map-host" ref={host}>
        <canvas ref={canvas} className="map-canvas" aria-label={t('火星地图', 'Map of Mars', l)} />
      </div>
      <div className="map-controls" role="group" aria-label={t('地图设置', 'Map settings', l)}>
        <select value={projection} onChange={e => void changeProjection(e.target.value as ProjectionId)} aria-label={t('投影', 'Projection', l)}>
          {PROJECTIONS.map(p => <option key={p.id} value={p.id}>{t(p.zh, p.en, l)}</option>)}
        </select>
        <fieldset>
          <legend>{t('科学数据', 'Scientific data', l)}</legend>
          <Toggle on={layers.relief} set={() => toggle('relief')}>{t('MOLA 地形', 'MOLA relief', l)}</Toggle>
          <Toggle on={layers.iau} set={() => toggle('iau')}>{t('IAU 地名', 'IAU names', l)}</Toggle>
          <Toggle on={layers.grid} set={() => toggle('grid')}>{t('经纬网', 'Graticule', l)}</Toggle>
        </fieldset>
        <fieldset>
          <legend>{t('小说设定（本站示意放置）', 'From the novels (placed by this site)', l)}</legend>
          <Toggle on={layers.authored} set={() => toggle('authored')}>{t('城市与运河', 'Cities & canals', l)}</Toggle>
          <Toggle on={layers.regions} set={() => toggle('regions')}>{t('国度范围', 'Realms', l)}</Toggle>
          <Toggle on={layers.horz} set={() => toggle('horz')}>{t('霍尔兹经线', 'Meridians of Horz', l)}</Toggle>
        </fieldset>
        <Legend l={l} />
      </div>
      {sel && <Panel entry={sel} l={l} close={() => { setSelected(null); history.replaceState(null, '', '/') }} />}
      <div className="readout" aria-live="off">
        {error ? <span className="err">{error}</span> : readout ? <Readout at={readout} index={index} relief={relief} l={l} /> : <span>{t('拖动旋转，滚轮或双指缩放，点击地点查看条目', 'Drag to turn, scroll or pinch to zoom, click a place for its entry', l)}</span>}
      </div>
    </main>
  )
}

function toBitmap(reuse: HTMLCanvasElement | undefined, rgba: Uint8ClampedArray<ArrayBuffer>, w: number, h: number) {
  const bitmap = reuse ?? document.createElement('canvas')
  bitmap.width = w; bitmap.height = h
  bitmap.getContext('2d')!.putImageData(new ImageData(rgba, w, h), 0, 0)
  return bitmap
}

function Toggle({ on, set, children }: { on: boolean; set: () => void; children: React.ReactNode }) {
  return <label className="toggle"><input type="checkbox" checked={on} onChange={set} />{children}</label>
}

function Legend({ l }: { l: Lang }) {
  return (
    <ul className="legend">
      <li><i className="dot stated" />{t('原著给出坐标', 'Coordinates stated in the novels', l)}</li>
      <li><i className="dot derived" />{t('由原著距离方位推得', 'Derived from distances and bearings', l)}</li>
      <li><i className="dot assumed" />{t('本站假定位置', 'Position assumed by this site', l)}</li>
      <li><i className="cross" />{t('IAU 正式地名（真实）', 'IAU name (real Mars)', l)}</li>
    </ul>
  )
}

function Readout({ at: [lon, lat], index, relief, l }: { at: [number, number]; index: AtlasIndex | null; relief: Relief | null; l: Lang }) {
  const z = elevationAt(relief, lon, lat)
  const horz = index ? wrap(lon - index.horzLon) : null
  return (
    <span>
      <b>IAU</b> {fmt(lat, 'N', 'S')} {fmt(lon, 'E', 'W')}
      {z !== null && <> · <b>MOLA</b> {Math.round(z).toLocaleString()} m</>}
      {horz !== null && <> · <b className="horz">{t('霍尔兹', 'Horz', l)}</b> {Math.abs(horz).toFixed(1)} {t('卡拉德', 'karads', l)} {horz >= 0 ? t('东', 'E', l) : t('西', 'W', l)}</>}
    </span>
  )
}

function Panel({ entry, l, close }: { entry: IndexEntry; l: Lang; close: () => void }) {
  const science = entry.layer === 'science'
  return (
    <aside className="panel">
      <button type="button" className="close" onClick={close} aria-label={t('关闭', 'Close', l)}>×</button>
      <p className={`tag ${science ? 'sci' : 'ill'}`}>{science ? t('科学数据 · IAU 地名', 'Scientific · IAU name', l) : basisText(entry, l)}</p>
      <h2>{tr(entry.name, l)}</h2>
      {l === 'zh' && entry.name.zh && <p className="alt">{entry.name.en}</p>}
      <p>{tr(entry.summary, l)}</p>
      <p><A href={`/entries/${encodeURIComponent(entry.id)}`}>{t('阅读条目 →', 'Read the entry →', l)}</A></p>
    </aside>
  )
}

export function basisText(entry: Pick<IndexEntry, 'basis'>, l: Lang) {
  switch (entry.basis) {
    case 'stated': return t('原著坐标 · 本站对应到真实火星', 'Coordinates from the novels · mapped to real Mars by this site', l)
    case 'derived': return t('由原著推得 · 示意位置', 'Derived from the novels · illustrative', l)
    case 'assumed': return t('本站假定 · 示意位置', 'Assumed by this site · illustrative', l)
    default: return t('小说设定', 'From the novels', l)
  }
}

// Used by the entry page's "show on map" link.
export function mapHref(id: string) { return `/?focus=${encodeURIComponent(id)}` }
export { navigate }
