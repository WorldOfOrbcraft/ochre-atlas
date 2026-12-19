// MOLA relief (scientific layer). The grid is the display copy that scripts/build-data.ts derives from the MGS MOLA
// MEGDR (docs/data-provenance.md): 721 × 361 nodes every 0.5°, metres above the areoid in steps of 20 m.
// Colours follow elevation; a hillshade from the same grid (sun from the north-west, 45° up) darkens slopes.
import type { GeoProjection } from 'd3-geo'
import type { ProjectionId, Viewport } from '@dajiaohuang/orbcraft'
import { RasterProjectionCache, renderElevationPalette, renderElevationPaletteSliced, sampleElevation } from '@dajiaohuang/orbcraft/terrain'
import { fastInverse } from '@dajiaohuang/orbcraft/terrain/fast-inverse'
import molaUrl from './data/mola-0p5.bin?url'
import { WorkerRpc } from '@dajiaohuang/orbcraft/render/worker'
import { reliefFrom, type Relief, type ReliefArrays } from './relief-grid'
import { MARS_PALETTE } from './palette'
export type { Relief } from './relief-grid'

let pending: Promise<Relief> | null = null

/** Fetches and decodes the grid in a worker (hillshade included), so the page keeps answering; on the page if no worker. */
export function loadRelief(): Promise<Relief> {
  const url = new URL(molaUrl, location.href).href
  pending ??= (async () => {
    const rpc = new WorkerRpc<{ url: string }, ReliefArrays>({
      create: () => { try { return new Worker(new URL('./relief.worker.ts', import.meta.url), { type: 'module' }) } catch { return null } },
    })
    try {
      const { values, shade } = await rpc.call({ url })
      return reliefFrom(values, shade)
    } catch {
      return (await import('./relief-decode')).fetchRelief(url)
    } finally {
      rpc.fail(null)
    }
  })()
  return pending
}

export { MARS_PALETTE }

/** The site's brightness from the hillshade: 0.35 + 0.9 · shade (0.7 where the shade grid has no value). */
const brightness = (relief: Relief) => (lon: number, lat: number) => 0.35 + 0.9 * (sampleElevation(relief.shade, lon, lat) ?? 0.7)

const cache = new RasterProjectionCache(8 * 1024 * 1024)

/** RGBA pixels of the relief under a projection, `width` × `height` pixels covering `viewport` CSS pixels. */
export function paintRelief(relief: Relief, projection: GeoProjection, projectionId: ProjectionId, viewport: Viewport, width: number, height: number, key: string): Uint8ClampedArray<ArrayBuffer> {
  return renderElevationPalette(relief.grid, { projection, projectionId, viewport, width, height, shade: brightness(relief), inverse: fastInverse }, MARS_PALETTE, cache, key) as Uint8ClampedArray<ArrayBuffer>
}

export function elevationAt(relief: Relief | null, lon: number, lat: number): number | null {
  return relief ? sampleElevation(relief.grid, lon, lat) : null
}

/**
 * The relief at rest, painted in slices of rows of about 8 ms so that no task runs long while the page loads or the
 * reader acts (`renderElevationPaletteSliced`, orbcraft 0.25). Resolves null when `signal` aborts.
 */
export async function paintReliefSliced(relief: Relief, projection: GeoProjection, projectionId: ProjectionId, viewport: Viewport, width: number, height: number, signal: AbortSignal): Promise<Uint8ClampedArray<ArrayBuffer> | null> {
  try {
    const rgba = await renderElevationPaletteSliced(relief.grid, { projection, projectionId, viewport, width, height, shade: brightness(relief) }, MARS_PALETTE, { budgetMs: 8, signal })
    return signal.aborted ? null : rgba as Uint8ClampedArray<ArrayBuffer>
  } catch (error) {
    if (signal.aborted) return null
    throw error
  }
}
