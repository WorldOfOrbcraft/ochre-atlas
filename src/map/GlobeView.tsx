// The globe of Mars with the MOLA relief standing out (scientific: the display grid of docs/data-provenance.md), under the
// places of the novels as this site places them (illustrative). A lazy chunk: three and the library's PlanetObject load
// when a reader asks for the globe, not with the map. The vertical exaggeration is drawn, labelled and the reader's own.
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { fitZoom, normalizeCamera, type Camera, type ElevationGrid } from '@dajiaohuang/orbcraft'
import { sampleElevation } from '@dajiaohuang/orbcraft/terrain'
import { defaultGestures, mapCameras, mountCameraView, tapPick, type CameraViewFrame } from '@dajiaohuang/orbcraft/view/interact'
import { layoutLabels, type LabelRequest } from '@dajiaohuang/orbcraft/labels'
import { PlanetObject, unitPosition } from '@dajiaohuang/orbcraft/three/planet'
import { t, tr, type Lang } from '../i18n'
import type { AtlasIndex, IndexEntry } from '../content/types'
import type { Relief } from './terrain'
import { FLOOR_M, MARS_PALETTE_ON_FLOOR } from './palette'
import { OCHRE_LAYERS, OCHRE_THEME } from './theme'

const MARS = { id: 'mars', name: 'Mars', radiusM: 3_389_500, coordinates: 'body-fixed-east-north-degrees' } as const
const FOV = 36
const LIMITS = { min: -1, max: 5 }
/** Camera distance (planet radii from the centre) with the whole globe in view, and the relief standing out of it. */
const FIT_DISTANCE = 1.14 / Math.sin(FOV * Math.PI / 360)
const EXAGGERATIONS = [1, 4, 8, 16]
// The flat map's colours (./theme): one place for the site's palette.
const COLORS = { city: OCHRE_THEME.point.fill, iau: OCHRE_LAYERS.iau, label: OCHRE_THEME.label.place.fill, halo: OCHRE_THEME.label.place.halo }

export interface GlobeViewProps {
  relief: Relief
  index: AtlasIndex | null
  showAuthored: boolean
  showIau: boolean
  selected: string | null
  camera: Camera
  lang: Lang
  onPick(id: string | null): void
  onCamera(camera: Camera): void
  onUnavailable(message: string): void
}

type Dot = { entry: IndexEntry; x: number; y: number; width: number; text: string }

export default function GlobeView(props: GlobeViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const [exaggeration, setExaggeration] = useState(8)
  const latest = useRef({ ...props, exaggeration })
  Object.assign(latest.current, props, { exaggeration })
  const redraw = useRef<(() => void) | null>(null)
  useEffect(() => { redraw.current?.() }, [props.index, props.showAuthored, props.showIau, props.selected, props.lang, exaggeration])

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch (error) {
      latest.current.onUnavailable(String(error))
      return
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x0d0a0a)
    renderer.domElement.className = 'globe-gl'
    const overlay = document.createElement('canvas')
    overlay.className = 'globe-labels'
    el.append(renderer.domElement, overlay)

    const scene = new THREE.Scene()
    const camera3 = new THREE.PerspectiveCamera(FOV, 1, 0.001, 100)
    const planet = new PlanetObject(MARS)
    planet.surface.setTerrainStyle({ palette: MARS_PALETTE_ON_FLOOR, hillshade: true })
    scene.add(planet)
    // The relief is a Float32Array at run time (the worker's transfer); the GPU path wants that type, once, so the texture is not rebuilt.
    const terrain: ElevationGrid = { ...latest.current.relief.grid, values: latest.current.relief.grid.values instanceof Float32Array ? latest.current.relief.grid.values : Float32Array.from(latest.current.relief.grid.values) }
    const place = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), toward = new THREE.Vector3(), light = new THREE.Vector3()
    let dots: Dot[] = []

    function draw(frame: CameraViewFrame) {
      const s = latest.current
      const { width, height } = frame.viewport
      const ratio = Math.min(devicePixelRatio, 2)
      renderer.setPixelRatio(ratio); renderer.setSize(width, height, false)
      renderer.domElement.style.width = overlay.style.width = '100%'; renderer.domElement.style.height = overlay.style.height = '100%'
      overlay.width = Math.round(width * ratio); overlay.height = Math.round(height * ratio)
      camera3.aspect = width / height; camera3.updateProjectionMatrix()

      // Camera: above the centre of the view, as far as the zoom says (the zoom of the whole globe in the map's
      // orthographic frame is where the globe fits).
      const fit = fitZoom('orthographic', frame.viewport, 24)
      const distance = 1 + (FIT_DISTANCE - 1) / 2 ** (frame.camera.zoom - fit)
      camera3.position.copy(unitPosition([frame.camera.longitude, frame.camera.latitude])).multiplyScalar(distance)
      camera3.lookAt(0, 0, 0); camera3.updateMatrixWorld()
      // The light comes from the upper left of the view, so the slopes read the same whichever way the globe turns.
      right.setFromMatrixColumn(camera3.matrixWorld, 0); up.setFromMatrixColumn(camera3.matrixWorld, 1)
      light.copy(camera3.position).normalize().addScaledVector(right, -0.7).addScaledVector(up, 0.6)
      planet.setLightDirection(light)
      planet.updateFrame(MARS, terrain, [], null, FLOOR_M, s.exaggeration, true)
      renderer.render(scene, camera3)

      // Places and their names over the globe: the front hemisphere only, each at its height on the relief.
      const ctx = overlay.getContext('2d')!
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.font = '12px system-ui, sans-serif'
      dots = []
      toward.copy(camera3.position).normalize()
      const limb = 1 / camera3.position.length()
      const entries = s.index ? s.index.entries.filter(e => e.point && ((e.layer === 'authored' && s.showAuthored) || (e.layer === 'science' && s.showIau))).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9)) : []
      for (const entry of entries) {
        if (entry.layer === 'science' && entry.rank === 5 && frame.camera.zoom < fit + 1 && entry.id !== s.selected) continue
        const [lon, lat] = entry.point!
        place.copy(unitPosition([lon, lat]))
        if (place.dot(toward) <= limb + 0.02) continue
        const metres = sampleElevation(s.relief.grid, lon, lat) ?? 0
        place.multiplyScalar(1 + Math.max(-0.2, metres / MARS.radiusM * s.exaggeration))
        place.project(camera3)
        const x = (place.x + 1) * width / 2, y = (1 - place.y) * height / 2
        if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue
        const on = entry.id === s.selected
        if ((entry.rank ?? 9) >= 3 && frame.camera.zoom < fit + 0.9 && !on) { dots.push({ entry, x, y, width: 0, text: '' }); continue }
        const text = tr(entry.name, s.lang)
        dots.push({ entry, x, y, width: ctx.measureText(text).width, text })
      }
      for (const dot of dots) {
        const city = dot.entry.layer === 'authored', on = dot.entry.id === s.selected
        ctx.beginPath()
        if (city) { ctx.arc(dot.x, dot.y, on ? 5 : 3.5, 0, Math.PI * 2); ctx.fillStyle = COLORS.city; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = COLORS.halo; ctx.stroke() }
        else { const r = on ? 4 : 2.5; ctx.moveTo(dot.x - r, dot.y); ctx.lineTo(dot.x + r, dot.y); ctx.moveTo(dot.x, dot.y - r); ctx.lineTo(dot.x, dot.y + r); ctx.strokeStyle = COLORS.iau; ctx.lineWidth = 1.3; ctx.stroke() }
      }
      const requests: LabelRequest<Dot>[] = dots.filter(d => d.text).sort((a, b) => Number(b.entry.id === s.selected) - Number(a.entry.id === s.selected)).map(dot => {
        const w = dot.width, candidates: number[] = []
        for (let attempt = 0; attempt < 4; attempt++) candidates.push(dot.x + (attempt < 2 ? 7 : -w - 7) + w / 2, dot.y + (attempt & 1 ? 10 : -8) + 7, attempt)
        return { kind: 'point', width: w, height: 14, candidates, data: dot }
      })
      ctx.lineWidth = 3; ctx.strokeStyle = COLORS.halo; ctx.lineJoin = 'round'; ctx.textBaseline = 'alphabetic'
      for (const label of layoutLabels(requests, { width, height, padding: 2, gap: 4, keepOut: [[0, height - 34, 420, height]], order: ['point'] })) {
        const dot = label.request.data!
        ctx.font = dot.entry.layer === 'authored' ? '600 12px system-ui, sans-serif' : 'italic 11.5px system-ui, sans-serif'
        ctx.strokeText(dot.text, label.box[0], label.box[1] + 11)
        ctx.fillStyle = dot.entry.layer === 'authored' ? COLORS.label : COLORS.iau
        ctx.fillText(dot.text, label.box[0], label.box[1] + 11)
      }
      renderer.domElement.dataset.ready = 'true'; renderer.domElement.dataset.exaggeration = String(s.exaggeration)
      renderer.domElement.dataset.places = String(dots.length)
    }

    // The camera starts where the flat map looks, with the whole globe in view.
    const first = normalizeCamera(latest.current.camera, 'orthographic', LIMITS)
    const view = mountCameraView(el, {
      model: mapCameras('orthographic'), camera: first, limits: LIMITS,
      gestures: [...defaultGestures({ wheel: { settleMs: 140 } }), tapPick({ onPick })],
      render: draw,
      onCameraChange: camera => latest.current.onCamera(camera),
    })
    function onPick(pixel: [number, number]) {
      let best: Dot | null = null, nearest = 14
      for (const dot of dots) { const d = Math.hypot(dot.x - pixel[0], dot.y - pixel[1]); if (d < nearest) { nearest = d; best = dot } }
      latest.current.onPick(best ? best.entry.id : null)
    }
    // A fresh view at the zoom of the whole globe unless the map was closer.
    const { viewport } = view.measure()
    view.controller.jumpTo(normalizeCamera({ ...first, zoom: Math.max(first.zoom, fitZoom('orthographic', viewport, 24)) }, 'orthographic', LIMITS))
    redraw.current = () => view.invalidate()
    return () => { redraw.current = null; view.dispose(); planet.dispose(); renderer.dispose(); renderer.domElement.remove(); overlay.remove() }
  }, [])

  return (
    <div className="globe">
      <div className="globe-host" ref={host} role="img" aria-label={t('火星球体，地形垂直夸大', 'Globe of Mars with the relief exaggerated vertically', props.lang)} />
      <label className="globe-exaggeration">
        {t('地形垂直夸大', 'Vertical exaggeration', props.lang)}
        <select value={exaggeration} onChange={e => setExaggeration(Number(e.target.value))}>
          {EXAGGERATIONS.map(x => <option key={x} value={x}>×{x}</option>)}
        </select>
      </label>
    </div>
  )
}
