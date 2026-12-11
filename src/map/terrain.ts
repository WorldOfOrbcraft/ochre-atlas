// MOLA relief (scientific layer). The grid is the display copy that scripts/build-data.ts derives from the MGS MOLA
// MEGDR (docs/data-provenance.md): 721 × 361 nodes every 0.5°, metres above the areoid in steps of 20 m.
// Colours follow elevation; a hillshade from the same grid (sun from the north-west, 45° up) darkens slopes.
import type { GeoProjection } from 'd3-geo'
import type { ProjectionId, Viewport } from '@dajiaohuang/orbcraft'
import { RasterProjectionCache, sampleElevation } from '@dajiaohuang/orbcraft/terrain'
import molaUrl from './data/mola-0p5.bin?url'
import { fetchRelief, reliefFrom, type Relief } from './relief-decode'
export type { Relief } from './relief-decode'

let pending: Promise<Relief> | null = null

/** Fetches and decodes the grid in a worker (hillshade included), so the page keeps answering; on the page if no worker. */
export function loadRelief(): Promise<Relief> {
  const url = new URL(molaUrl, location.href).href
  pending ??= new Promise<Relief>((resolve, reject) => {
    let worker: Worker
    try { worker = new Worker(new URL('./relief.worker.ts', import.meta.url), { type: 'module' }) } catch { fetchRelief(url).then(resolve, reject); return }
    worker.onmessage = (event: MessageEvent<{ values: Float32Array; shade: Float32Array } | { error: string }>) => {
      worker.terminate()
      if ('error' in event.data) fetchRelief(url).then(resolve, reject)
      else resolve(reliefFrom(event.data.values, event.data.shade))
    }
    worker.onerror = () => { worker.terminate(); fetchRelief(url).then(resolve, reject) }
    worker.postMessage(url)
  })
  return pending
}

/** Elevation stops in metres and colours: deep basins dark rust, plains ochre, highlands pale, volcano summits white. */
export const MARS_PALETTE: readonly (readonly [number, readonly [number, number, number]])[] = [
  [-8000, [62, 24, 16]], [-4000, [112, 44, 24]], [-2000, [156, 70, 36]], [0, [190, 104, 54]], [2000, [210, 134, 76]],
  [4000, [222, 158, 98]], [8000, [232, 186, 134]], [14000, [242, 212, 176]], [21000, [252, 238, 222]],
]

function colourAt(elevation: number, out: Uint8ClampedArray, offset: number, light: number) {
  const p = MARS_PALETTE
  let r = p[p.length - 1]![1][0], g = p[p.length - 1]![1][1], b = p[p.length - 1]![1][2]
  if (elevation <= p[0]![0]) [r, g, b] = p[0]![1]
  else for (let i = 1; i < p.length; i++) {
    const [e1, c1] = p[i]!, [e0, c0] = p[i - 1]!
    if (elevation > e1) continue
    const t = (elevation - e0) / (e1 - e0)
    r = c0[0] + t * (c1[0] - c0[0]); g = c0[1] + t * (c1[1] - c0[1]); b = c0[2] + t * (c1[2] - c0[2])
    break
  }
  const f = 0.35 + 0.9 * light
  out[offset] = r * f; out[offset + 1] = g * f; out[offset + 2] = b * f; out[offset + 3] = 255
}

const cache = new RasterProjectionCache(8 * 1024 * 1024)

/** RGBA pixels of the relief under a projection, `width` × `height` pixels covering `viewport` CSS pixels. */
export function paintRelief(relief: Relief, projection: GeoProjection, projectionId: ProjectionId, viewport: Viewport, width: number, height: number, key: string): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
  // /terrain exports the pixel visitor only through the cache (library request: a palette render with hillshade).
  cache.visit(key, projection, projectionId, { viewport, width, height }, (offset, [lon, lat]) => {
    const z = sampleElevation(relief.grid, lon, lat)
    if (z === null) return
    colourAt(z, rgba, offset, sampleElevation(relief.shade, lon, lat) ?? 0.7)
  })
  return rgba
}

export function elevationAt(relief: Relief | null, lon: number, lat: number): number | null {
  return relief ? sampleElevation(relief.grid, lon, lat) : null
}

/**
 * The relief at rest, painted in slices of rows of about 8 ms so that no task runs long while the page loads or the
 * reader acts (library request: a time-sliced `renderElevationPalette`). A pixel is on the planet when the
 * projection's inverse gives a point that projects back onto it. Resolves null when `signal` aborts.
 */
export async function paintReliefSliced(relief: Relief, projection: GeoProjection, viewport: Viewport, width: number, height: number, signal: AbortSignal): Promise<Uint8ClampedArray<ArrayBuffer> | null> {
  const rgba = new Uint8ClampedArray(new ArrayBuffer(width * height * 4))
  const sx = viewport.width / width, sy = viewport.height / height
  const tolerance = Math.max(sx, sy)
  const invert = projection.invert!
  let deadline = performance.now() + 8
  for (let y = 0; y < height; y++) {
    const py = (y + 0.5) * sy
    for (let x = 0; x < width; x++) {
      const px = (x + 0.5) * sx
      const ll = invert([px, py])
      if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) continue
      const back = projection(ll)
      if (!back || Math.abs(back[0] - px) > tolerance || Math.abs(back[1] - py) > tolerance) continue
      const z = sampleElevation(relief.grid, ll[0], ll[1])
      if (z === null) continue
      colourAt(z, rgba, (y * width + x) * 4, sampleElevation(relief.shade, ll[0], ll[1]) ?? 0.7)
    }
    if (performance.now() > deadline) {
      await new Promise(resolve => setTimeout(resolve, 0))
      if (signal.aborted) return null
      deadline = performance.now() + 8
    }
  }
  return signal.aborted ? null : rgba
}
