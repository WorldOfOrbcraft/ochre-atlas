// The atlas map: the real Mars (MOLA relief, IAU names: scientific) under the places of the novels as this site
// places them (illustrative), each layer labelled and switchable. Coordinates are IAU planetocentric, east-positive
// longitude; the readout also gives Barsoomian coordinates (karads east of the meridian of Horz) for the site's
// choice of that meridian.
import marsExtents from './data/mars-mdim21.json'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { fitZoom, matchZoom, normalizeCamera, visiblePointProjector, invertPoint, type Camera, type ProjectionId } from '@dajiaohuang/orbcraft'
import { azimuthalEquidistantChoice, equalEarthChoice, equirectangularChoice, interruptedMollweideChoice, mollweideChoice, orthographicChoice, stereographicChoice, type ProjectionChoice } from '@dajiaohuang/orbcraft/projections/catalog'
import { mapPath, prepareMapCanvas } from '@dajiaohuang/orbcraft/view'
import { defaultGestures, doubleTapZoom, mapCameras, mountCameraView, tapPick, type CameraViewFrame } from '@dajiaohuang/orbcraft/view/interact'
import { drawRegions } from '@dajiaohuang/orbcraft/overlays'
import { pathPicker, pickFirst, pointPicker, type Picker } from '@dajiaohuang/orbcraft/overlays/pick'
import { graticule } from '@dajiaohuang/orbcraft/guides'
import { graticuleLabelRequests, layoutLabels, regionLabelAnchors, regionLabelCandidates, type GraticuleLabelData, type LabelRequest, type RegionLabelAnchor } from '@dajiaohuang/orbcraft/labels'
import type { Region, RegionLayer } from '@dajiaohuang/orbcraft/content'
import { isSeamStep } from '@dajiaohuang/orbcraft/content/antimeridian'
import { t, tr, useLang, type Lang } from '../i18n'
import { A } from '../shell'
import { LayerToggles, MapCard, ProjectionSelect, ZoomControls } from '@dajiaohuang/orbcraft/react/map-ui'
import { Badge, StateMessage } from '@dajiaohuang/orbcraft/react/ui'
import { OCHRE_THEME as THEME, OCHRE_LAYERS as COLORS } from './theme'
import { loadIndex } from '../content/data'
import type { AtlasIndex, IndexEntry } from '../content/types'
import { elevationAt, loadRelief, paintRelief, paintReliefSliced, type Relief } from './terrain'
import { loadRegions } from './regions'
import { PlacementLegend } from '@dajiaohuang/orbcraft/react/model'
import { BASIS_GLYPHS, PLACEMENT_BASES, PLACEMENT_REGISTRY } from '../content/placement'

// The globe (three and the library's PlanetObject) is its own chunk, fetched when the reader asks for it.
const GlobeView = lazy(() => import('./GlobeView'))
const extentById = new Map(marsExtents.features.map(feature => [feature.id, feature]))

type Layers = { relief: boolean; iau: boolean; authored: boolean; regions: boolean; horz: boolean; grid: boolean }
// The menu from the library's catalogue (orbcraft 0.25 `./projections/catalog`): names in both languages, and each
// projection beyond the core five loads its own chunk on first choice. Stereographic opens on a pole (conformal, for
// the polar caps); interrupted Mollweide unrolls the whole planet in lobes, the realms cut at its seams by drawRegions.
const PROJECTIONS: readonly ProjectionChoice[] = [orthographicChoice, equirectangularChoice, equalEarthChoice, mollweideChoice,
  azimuthalEquidistantChoice, stereographicChoice, interruptedMollweideChoice]
const LIMITS = { min: -1, max: 6 }

const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180
const fmt = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(1)}°${v >= 0 ? pos : neg}`

const REGION_FILL: Record<string, string> = {
  nation: 'rgba(240,190,80,0.20)', horde: 'rgba(130,200,110,0.20)', polar: 'rgba(170,210,255,0.22)', wild: 'rgba(200,120,200,0.16)', marsh: 'rgba(80,190,160,0.22)',
}

interface Drawn { id: string; x: number; y: number; radius: number }
type PlaceLabel = { id: string; x: number; y: number; width: number; text: string; kind: 'city' | 'iau' }
type MapLabel = { place: PlaceLabel } | { realm: string } | { grid: GraticuleLabelData }
/** Places first, then realms in the room left, then the graticule (one layout, ./labels). */
const LABEL_ORDER = ['point', 'region', 'graticule']
const GRID = graticule({ step: [30, 30] })

/** A place's four label positions as the earlier placeMapLabels tried them (right/left of the dot, above/below). */
function placeRequest(label: PlaceLabel): LabelRequest<MapLabel> {
  const w = label.width, candidates: number[] = []
  for (let attempt = 0; attempt < 4; attempt++) candidates.push(label.x + (attempt < 2 ? 7 : -w - 7) + w / 2, label.y + (attempt & 1 ? 10 : -8) + 7, attempt)
  return { kind: 'point', width: w, height: 14, candidates, data: { place: label } }
}

/** Where a realm's name may go (inside its outline, which the build cut at ±180° and closed along the poles), once per layer. */
const anchorCache = new WeakMap<RegionLayer, Map<string, RegionLabelAnchor[]>>()
function realmAnchors(layer: RegionLayer) {
  let anchors = anchorCache.get(layer)
  if (!anchors) {
    anchors = new Map()
    for (const region of layer.regions) {
      const g = region.geometry
      if (g.type === 'Polygon' || g.type === 'MultiPolygon') anchors.set(region.id, regionLabelAnchors(g))
    }
    anchorCache.set(layer, anchors)
  }
  return anchors
}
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
  const [globe, setGlobe] = useState(false)
  const [controller, setController] = useState<ReturnType<typeof mountCameraView>['controller'] | null>(null)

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
      const zoom = viewport && Math.min(viewport.width, viewport.height) > 48 ? fitZoom(state.current.projection, viewport, 24) + 1 : 1.5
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
    setController(v.controller)
    // Start with the whole globe in view, unless an entry asked for a closer look.
    if (!focus) {
      const { viewport } = v.measure()
      state.current.camera = normalizeCamera({ ...state.current.camera, zoom: fitZoom('orthographic', viewport, 24) }, 'orthographic', LIMITS)
      v.controller.jumpTo(state.current.camera)
    }
    return () => { v.dispose(); view.current = null; setController(null) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { view.current?.invalidate() }, [projection, layers, index, relief, regions, selected, l])
  // Back from the globe, the flat map looks where the globe turned to.
  useEffect(() => {
    if (!globe) view.current?.controller.jumpTo(normalizeCamera(state.current.camera, state.current.projection, LIMITS))
  }, [globe])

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
    ctx.fillStyle = THEME.background
    ctx.fillRect(0, 0, width, height)
    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = THEME.ocean; ctx.fill()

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
          void paintReliefSliced(relief, proj, s.projection, frame.viewport, fw, fh, job.signal).then(rgba => {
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
      for (const line of GRID) path(line)
      ctx.strokeStyle = THEME.graticule.stroke; ctx.lineWidth = THEME.graticule.width; ctx.stroke()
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
    const labels: PlaceLabel[] = []
    ctx.font = '12px system-ui, sans-serif'
    const project = visiblePointProjector(proj)

    // Illustrative: regions of the novels as this site draws them.
    drawn.current.regions = []
    if (s.layers.authored && s.layers.regions && s.regions) {
      drawn.current.regions = drawRegions(ctx, proj, s.regions, {
        fill: region => REGION_FILL[String(region.attributes?.kind ?? 'nation')] ?? REGION_FILL.nation!,
        stroke: THEME.region.stroke.stroke, strokeWidth: THEME.region.stroke.width, seams: isSeamStep,
        selected: s.selected ? s.regions.regions.find(r => r.ref === s.selected)?.id ?? null : null,
        hovered: s.hovered ? s.regions.regions.find(r => r.ref === s.hovered)?.id ?? null : null,
      })
    }
    if (s.layers.authored && s.index) {
      ctx.beginPath()
      for (const canal of s.index.canals) path({ type: 'LineString', coordinates: canal.coords })
      ctx.strokeStyle = THEME.line.river.stroke; ctx.lineWidth = THEME.line.river.width; ctx.stroke()
    }

    const visible = (e: IndexEntry) => e.point && ((e.layer === 'authored' && s.layers.authored) || (e.layer === 'science' && s.layers.iau))
    const entries = s.index ? s.index.entries.filter(visible).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9)) : []
    const regionalZoom = Math.min(width, height) > 48 ? fitZoom(s.projection, frame.viewport, 24) + 1 : Infinity
    if (s.layers.iau) {
      ctx.save()
      ctx.strokeStyle = COLORS.iau
      ctx.lineWidth = 1.2
      ctx.setLineDash([4, 3])
      ctx.beginPath()
      for (const feature of marsExtents.features) {
        if (frame.camera.zoom < regionalZoom && feature.id !== s.selected) continue
        path({ type: 'MultiLineString', coordinates: feature.geometry.coordinates.flat() })
      }
      ctx.stroke()
      ctx.restore()
    }
    for (const e of entries) {
      if (e.layer === 'science' && e.rank === 5 && frame.camera.zoom < regionalZoom && e.id !== s.selected) continue
      const p = project(e.point!)
      if (!p) continue
      const [x, y] = p
      if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue
      const minor = (e.rank ?? 9) >= 3 && frame.camera.zoom < 0.9
      const on = e.id === s.selected || e.id === s.hovered
      if (e.layer === 'authored') {
        const r = on ? 5.5 : 4
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2)
        if (e.basis === 'stated') { ctx.fillStyle = THEME.point.fill; ctx.fill() }
        else { ctx.fillStyle = 'rgba(20,10,8,0.6)'; ctx.fill(); if (e.basis === 'assumed') ctx.setLineDash([2, 2]); ctx.strokeStyle = THEME.point.fill; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]) }
        if (on) { ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.strokeStyle = THEME.point.selected; ctx.lineWidth = 1.2; ctx.stroke() }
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
    const requests: LabelRequest<MapLabel>[] = labels.map(placeRequest)
    if (s.layers.authored && s.layers.regions && s.regions) {
      const anchors = realmAnchors(s.regions)
      ctx.font = THEME.label.region.font
      // A realm named like a place already labelled (Helium the nation, Helium the city) is not named twice.
      const named = new Set(labels.map(l => l.text))
      for (const region of s.regions.regions) {
        const text = tr(region.name ?? { en: region.id }, s.lang), w = ctx.measureText(text).width + 4
        if (named.has(text)) continue
        requests.push({ kind: 'region', width: w, height: 14, candidates: regionLabelCandidates(anchors.get(region.id) ?? [], proj, w, 14, { minSize: 24, overflow: 0.02 }), data: { realm: text } })
      }
    }
    if (s.layers.grid) {
      ctx.font = THEME.graticule.label.font
      // Looking down on a pole (the stereographic and azimuthal views) the meridians are named round the rim of the drawn
      // disc, where each ends, and not beside the parallels' labels near the pole (orbcraft 0.26 `rim`); elsewhere a
      // line also gets a label where it ends at the limb or at the edge of a lobe.
      const polar = (s.projection === 'stereographic' || s.projection === 'azimuthal-equidistant') && Math.abs(frame.camera.latitude) > 60
      for (const r of graticuleLabelRequests(GRID, proj, { measure: text => [ctx.measureText(text).width + 4, 13], extent: [[0, 0], [width, height - 34]], kind: 'graticule', rim: polar ? { meridian: 'only' } : 'also' })) requests.push({ ...r, data: { grid: r.data! } })
    }
    ctx.lineWidth = THEME.label.place.haloWidth; ctx.strokeStyle = THEME.label.place.halo; ctx.lineJoin = 'round'
    for (const label of layoutLabels(requests, { width, height, padding: 2, gap: 4, keepOut: [[0, height - 34, 420, height]], order: LABEL_ORDER })) {
      const d = label.request.data!
      if ('place' in d) {
        const left = label.box[0], top = label.box[1]
        ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'
        ctx.font = d.place.kind === 'city' ? THEME.label.place.font : COLORS.iauFont
        ctx.strokeText(d.place.text, left, top + 11)
        ctx.fillStyle = d.place.kind === 'city' ? THEME.label.place.fill : COLORS.iau
        ctx.fillText(d.place.text, left, top + 11)
      } else {
        const text = 'realm' in d ? d.realm : d.grid.text
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.font = 'realm' in d ? THEME.label.region.font : THEME.graticule.label.font
        ctx.strokeText(text, label.x, label.y)
        ctx.fillStyle = 'realm' in d ? THEME.label.region.fill : THEME.graticule.label.fill
        ctx.fillText(text, label.x, label.y)
      }
    }
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'
    if (!drawnMarked && s.relief && s.index && (!s.layers.authored || !s.layers.regions || s.regions)) { drawnMarked = true; performance.mark('map-drawn') }
  }

  async function changeProjection(next: ProjectionId) {
    await PROJECTIONS.find(choice => choice.id === next)?.load()
    const c = state.current.camera
    let camera: Camera = { ...c, zoom: matchZoom(projection, next, c) }
    if (next === 'azimuthal-equidistant') camera = { longitude: c.longitude, latitude: c.latitude >= 0 ? 90 : -90, zoom: 0.2 }
    if (next === 'stereographic') camera = { longitude: c.longitude, latitude: c.latitude >= 0 ? 90 : -90, zoom: Math.max(c.zoom, 0.4) }
    state.current.camera = normalizeCamera(camera, next, LIMITS)
    state.current.projection = next
    view.current?.controller.setModel(mapCameras(next), state.current.camera, LIMITS)
    setProjection(next)
  }

  const sel = useMemo(() => index?.entries.find(e => e.id === selected) ?? null, [index, selected])
  const toggle = (key: keyof Layers) => setLayers(prev => ({ ...prev, [key]: !prev[key] }))

  return (
    <div className="map-page">
      <h1 className="oc-sr-only">{t('赭色图集：伯勒斯火星小说的非官方地图', 'Ochre Atlas: an unofficial map of Burroughs’s Mars novels', l)}</h1>
      <div className="map-host" ref={host}>
        <canvas ref={canvas} className="map-canvas" aria-label={t('火星地图', 'Map of Mars', l)} />
      </div>
      {globe && relief && (
        <Suspense fallback={<StateMessage kind="loading" className="globe globe-loading">{t('正在载入球体…', 'Loading the globe…', l)}</StateMessage>}>
          <GlobeView relief={relief} index={index} showAuthored={layers.authored} showIau={layers.iau} selected={selected} camera={state.current.camera} lang={l}
            onPick={id => { setSelected(id); history.replaceState(null, '', id ? `/?focus=${encodeURIComponent(id)}` : '/') }}
            onCamera={camera => { state.current.camera = { ...state.current.camera, longitude: camera.longitude, latitude: camera.latitude } }}
            onUnavailable={message => { setError(`${t('此设备无法显示球体：', 'This device cannot show the globe: ', l)}${message}`); setGlobe(false) }} />
        </Suspense>
      )}
      <div className="map-controls" role="group" aria-label={t('地图设置', 'Map settings', l)}>
        {/* The globe has no projection: the fieldset disables the menu while it shows. */}
        <fieldset className="projection" disabled={globe}>
          <ProjectionSelect choices={PROJECTIONS} value={projection} grouped={false} language={l} onChange={choice => void changeProjection(choice.id)} labels={{ projection: t('投影', 'Projection', l) }} />
        </fieldset>
        <label className="toggle globe-toggle"><input type="checkbox" checked={globe} disabled={!relief} onChange={() => setGlobe(g => !g)} />{t('立体球体（地形夸大）', '3D globe (relief exaggerated)', l)}</label>
        <LayerToggles title={t('科学数据', 'Scientific data', l)} values={layers} onChange={id => toggle(id as keyof Layers)} layers={[
          { id: 'relief', label: t('MOLA 地形', 'MOLA relief', l) },
          { id: 'iau', label: t('IAU 地名', 'IAU names', l) },
          { id: 'grid', label: t('经纬网', 'Graticule', l) }]} />
        <LayerToggles title={t('小说设定（本站示意放置）', 'From the novels (placed by this site)', l)} values={layers} onChange={id => toggle(id as keyof Layers)} layers={[
          { id: 'authored', label: t('城市与运河', 'Cities & canals', l) },
          { id: 'regions', label: t('国度范围', 'Realms', l) },
          { id: 'horz', label: t('霍尔兹经线', 'Meridians of Horz', l) }]} />
        <Legend l={l} />
      </div>
      {!globe && <ZoomControls controller={controller} position="bottom-right" labels={{ group: t('缩放', 'Zoom', l), in: t('放大', 'Zoom in', l), out: t('缩小', 'Zoom out', l) }} />}
      {sel && <Panel entry={sel} l={l} close={() => { setSelected(null); history.replaceState(null, '', '/') }} />}
      <div className="readout" aria-live="off">
        {error ? <span className="err">{error}</span> : readout ? <Readout at={readout} index={index} relief={relief} l={l} /> : <span>{t('拖动旋转，滚轮或双指缩放，点击地点查看条目', 'Drag to turn, scroll or pinch to zoom, click a place for its entry', l)}</span>}
      </div>
    </div>
  )
}

function toBitmap(reuse: HTMLCanvasElement | undefined, rgba: Uint8ClampedArray<ArrayBuffer>, w: number, h: number) {
  const bitmap = reuse ?? document.createElement('canvas')
  bitmap.width = w; bitmap.height = h
  bitmap.getContext('2d')!.putImageData(new ImageData(rgba, w, h), 0, 0)
  return bitmap
}

function Legend({ l }: { l: Lang }) {
  return (
    <div className="legend">
      <PlacementLegend bases={PLACEMENT_BASES} language={l} registry={PLACEMENT_REGISTRY} glyphs={BASIS_GLYPHS} />
      <p><i className="cross" />{t('IAU 正式地名（真实）', 'IAU name (real Mars)', l)}</p>
      <p>{t('虚线：IAU 地名范围（MDIM 2.1）', 'Dashed lines: IAU naming extents (MDIM 2.1)', l)}</p>
    </div>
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
  const extent = extentById.get(entry.id)
  return (
    <MapCard className="panel" position="top-right" headingLevel={2} title={tr(entry.name, l)} onClose={close} closeLabel={t('关闭', 'Close', l)}>
      <Badge className={`tag ${science ? 'sci' : 'ill'}`} tone={science ? undefined : 'illustrative'}>{science ? t('科学数据 · IAU 地名', 'Scientific · IAU name', l) : basisText(entry, l)}</Badge>
      {l === 'zh' && entry.name.zh && <p className="alt" lang="en">{entry.name.en}</p>}
      <p>{tr(entry.summary, l)}</p>
      {extent && <p><a href={extent.properties.source}>{t('IAU 地名范围', 'IAU naming extent', l)}</a>{t('。', '. ', l)}{t('虚线标出地名适用范围，峡谷边缘不以此为准。', 'The dashed line marks where the name applies. The canyon rim requires separate measurements.', l)}</p>}
      <p><A href={`/entries/${encodeURIComponent(entry.id)}`}>{t('阅读条目 →', 'Read the entry →', l)}</A></p>
    </MapCard>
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
