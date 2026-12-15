// The MOLA display grid's shape and the Relief pair, without the decoder: the map page imports only this, so the
// decoder and the library's hillshade (with its WASM kernel) stay in the worker and the fallback chunk.
import type { ElevationGridView } from '@dajiaohuang/orbcraft'

export const MOLA_STEP_M = 20
export const W = 721, H = 361
export const BOUNDS: [number, number, number, number] = [-180, -90, 180, 90]

/** The two grids as transferable arrays (what the worker sends back). */
export interface ReliefArrays { values: Float32Array; shade: Float32Array }

export interface Relief {
  grid: ElevationGridView
  shade: ElevationGridView
}

export function reliefFrom(values: Float32Array, shade: Float32Array): Relief {
  return { grid: { width: W, height: H, values, bounds: BOUNDS }, shade: { width: W, height: H, values: shade, bounds: BOUNDS } }
}
