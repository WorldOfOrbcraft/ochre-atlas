// Decoding of the MOLA display copy and its hillshade: no DOM, shared by the page, its worker and the tests.
import type { ElevationGridView } from '@dajiaohuang/orbcraft'
import { readMaybeGzip } from '@dajiaohuang/orbcraft/data/stream'

export const MOLA_STEP_M = 20
const W = 721, H = 361
const BOUNDS: [number, number, number, number] = [-180, -90, 180, 90]

/** The two grids as transferable arrays (what the worker sends back). */
export interface ReliefArrays { values: Float32Array; shade: Float32Array }

export interface Relief {
  grid: ElevationGridView
  shade: ElevationGridView
}

export function reliefFrom(values: Float32Array, shade: Float32Array): Relief {
  return { grid: { width: W, height: H, values, bounds: BOUNDS }, shade: { width: W, height: H, values: shade, bounds: BOUNDS } }
}

export async function fetchRelief(url: string): Promise<Relief> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`MOLA grid: HTTP ${response.status}`)
  const bytes = await readMaybeGzip(response.body, { maximumEncodedBytes: 1 << 20, maximumBytes: W * H * 2 })
  return decodeRelief(new Uint8Array(bytes))
}

/** Decodes the row-differenced int16 steps (little-endian) into metres and derives the hillshade. */
export function decodeRelief(bytes: Uint8Array): Relief {
  if (bytes.byteLength !== W * H * 2) throw Error(`MOLA grid: expected ${W * H * 2} bytes, got ${bytes.byteLength}`)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const values = new Float32Array(W * H)
  for (let j = 0; j < H; j++) {
    let step = 0
    for (let i = 0; i < W; i++) {
      const k = j * W + i
      step = i === 0 ? view.getInt16(k * 2, true) : step + view.getInt16(k * 2, true)
      values[k] = step * MOLA_STEP_M
    }
  }
  return reliefFrom(values, hillshade(values))
}

// Mars mean radius 3,389.5 km (IAU WGCCRE 2015): 0.5° of latitude is 29.58 km.
const CELL_M = (Math.PI * 3_389_500) / 360

function hillshade(z: Float32Array): Float32Array {
  const out = new Float32Array(z.length)
  const az = (315 * Math.PI) / 180, alt = (45 * Math.PI) / 180, exaggeration = 12
  for (let j = 0; j < H; j++) {
    const lat = 90 - j * 0.5
    const dx = Math.max(CELL_M * Math.cos((lat * Math.PI) / 180), CELL_M * 0.05) * 2
    const dy = CELL_M * 2
    const n = Math.max(j - 1, 0), s = Math.min(j + 1, H - 1)
    for (let i = 0; i < W; i++) {
      const w = i === 0 ? W - 2 : i - 1, e = i === W - 1 ? 1 : i + 1
      const gx = ((z[j * W + e]! - z[j * W + w]!) / dx) * exaggeration
      const gy = ((z[n * W + i]! - z[s * W + i]!) / dy) * exaggeration
      const slope = Math.atan(Math.hypot(gx, gy))
      const aspect = Math.atan2(gy, -gx)
      const v = Math.sin(alt) * Math.cos(slope) + Math.cos(alt) * Math.sin(slope) * Math.cos(az - Math.PI / 2 - aspect)
      out[j * W + i] = Math.max(0, v)
    }
  }
  return out
}

