// Decoding of the MOLA display copy and its hillshade: no DOM, shared by the page, its worker and the tests.
import { BOUNDS, H, MOLA_STEP_M, W, reliefFrom, type Relief } from './relief-grid'
import { readMaybeGzip } from '@dajiaohuang/orbcraft/data/stream'
import { hillshadeGrid, hillshadeLight } from '@dajiaohuang/orbcraft/terrain'

export { reliefFrom, type Relief, type ReliefArrays } from './relief-grid'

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

// Mars mean radius 3,389.5 km (IAU WGCCRE 2015), light from the north-west at 45°, relief exaggerated 12 times; the
// library's whole-grid hillshade (one contract with homo and the Three terrain, WASM where it exists).
const MARS_RADIUS_M = 3_389_500
const SHADE = { radiusM: MARS_RADIUS_M, style: { light: hillshadeLight(315, 45), clamp: [0, Infinity] as [number, number] }, exaggeration: 12, minCosLatitude: 0.05 }

function hillshade(values: Float32Array): Float32Array {
  return hillshadeGrid({ width: W, height: H, values, bounds: BOUNDS }, SHADE)
}
