// Builds the site's scientific data from local snapshots of public-domain sources (docs/data-provenance.md):
//   bun scripts/build-data.ts
// Inputs (fetched by scripts/fetch-sources.ts into .local/sources, not committed):
//   mola/megt90n000cb.img  MGS MOLA MEGDR, 4 pixels per degree, MSB int16 metres above the areoid (PDS, NASA)
//   iau/MARS_nomenclature_center_pts.dbf  USGS/IAU Gazetteer of Planetary Nomenclature, Mars centre points
// Outputs (committed; the sources stay as they are, these are derived copies):
//   src/map/data/mola-0p5.bin   node grid 721 × 361 (0.5°, -180..180 E, 90..-90 N), int16 LE in steps of
//                               STEP_M metres, each row stored as differences along the row, gzip -9
//                               (decoded by src/map/terrain.ts). A display copy: 2 × 2 cell means, rounded to 20 m.
//   src/content/iau-features.json  major named features (IAU-approved), longitude east-positive -180..180
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const SRC = '.local/sources'

// --- MOLA -----------------------------------------------------------------------------------------------------
const W = 1440, H = 720 // cells: sample s (0-based) is centred on 0.125 + s/4 °E, line l on 89.875 - l/4 °N
const raw = readFileSync(`${SRC}/mola/megt90n000cb.img`)
if (raw.length !== W * H * 2) throw Error(`MOLA: expected ${W * H * 2} bytes, got ${raw.length}`)
const cell = (line: number, sample: number) => raw.readInt16BE((line * W + ((sample % W) + W) % W) * 2)

const NW = 721, NH = 361 // nodes every 0.5°
const nodes = new Int16Array(NW * NH)
let min = Infinity, max = -Infinity
for (let j = 0; j < NH; j++) {
  const lat = 90 - j * 0.5
  for (let i = 0; i < NW; i++) {
    const lon = -180 + i * 0.5
    const east = (lon + 360) % 360
    // Mean of the 2 × 2 block of cells around the node (cell centres at ±0.125 and ±0.375 from it).
    const s0 = Math.round((east - 0.125) * 4) - 1, l0 = Math.round((89.875 - lat) * 4) - 1
    let sum = 0, n = 0
    for (let dl = 0; dl < 2; dl++) for (let ds = 0; ds < 2; ds++) {
      const line = l0 + dl
      if (line < 0 || line >= H) continue
      sum += cell(line, s0 + ds); n++
    }
    const v = Math.round(sum / n)
    nodes[j * NW + i] = v
    min = Math.min(min, v); max = Math.max(max, v)
  }
}
// Differences along each row compress about a third better than the values.
const STEP_M = 20
const steps = nodes.map(v => Math.round(v / STEP_M))
const deltas = new Int16Array(nodes.length)
for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
  const k = j * NW + i
  deltas[k] = i === 0 ? steps[k]! : steps[k]! - steps[k - 1]!
}
const bin = gzipSync(new Uint8Array(deltas.buffer), { level: 9 })
mkdirSync('src/map/data', { recursive: true })
writeFileSync('src/map/data/mola-0p5.bin', bin)
console.log(`MOLA: ${NW}×${NH} nodes, ${min}..${max} m, steps of ${STEP_M} m, ${bin.length} bytes gzip`)

// --- IAU nomenclature -------------------------------------------------------------------------------------------
const dbf = readFileSync(`${SRC}/iau/MARS_nomenclature_center_pts.dbf`)
const count = dbf.readUInt32LE(4), headerLength = dbf.readUInt16LE(8), recordLength = dbf.readUInt16LE(10)
const fields: { name: string; length: number }[] = []
for (let p = 32; dbf[p] !== 0x0d; p += 32) fields.push({ name: dbf.subarray(p, p + 11).toString('latin1').replace(/\0.*$/, ''), length: dbf[p + 16] })
const decoder = new TextDecoder('utf-8', { fatal: true })
const text = (bytes: Uint8Array) => { try { return decoder.decode(bytes) } catch { return new TextDecoder('windows-1252').decode(bytes) } }
const records: Record<string, string>[] = []
for (let r = 0; r < count; r++) {
  const start = headerLength + r * recordLength
  if (dbf[start] === 0x2a) continue // deleted
  let o = start + 1
  const record: Record<string, string> = {}
  for (const f of fields) { record[f.name] = text(dbf.subarray(o, o + f.length)).trim(); o += f.length }
  records.push(record)
}
// Large features of the kinds a reader looks for on a whole-planet map, and craters named for people this atlas is about.
const kinds: Record<string, string> = { MO: 'mons', PL: 'planitia', PM: 'planum', VA: 'vallis', TA: 'terra', CM: 'chasma', PE: 'patera', VS: 'vastitas', AA: 'crater', TH: 'tholus', LA: 'labyrinthus', FO: 'fossa', CH: 'chaos', SC: 'scopulus', DO: 'dorsum', MN: 'mensa' }
const people = new Set(['Burroughs', 'Lowell', 'Schiaparelli', 'Wells', 'Antoniadi', 'Flammarion', 'Gale', 'Jezero', 'Huygens'])
const minSize: Record<string, number> = { mons: 350, planitia: 700, planum: 700, vallis: 700, terra: 1000, chasma: 800, patera: 250, vastitas: 0, crater: 400, tholus: 150, labyrinthus: 600, fossa: 1500, chaos: 500 }
// Gazetteer feature IDs in the Valles Marineris region, selected for the local view.
const regionalIds = new Set([1712, 2096, 3812, 3484, 476, 1013, 1809, 2402, 4184, 2874, 4476, 4478])
const regional = (link: string) => regionalIds.has(Number(link.split('/').at(-1)))
const features = records
  .filter(r => r.approval === 'Adopted by IAU' && kinds[r.code])
  .map(r => ({ r, kind: kinds[r.code]!, diameter: Number(r.diameter) }))
  .filter(({ r, kind, diameter }) => people.has(r.name) || regional(r.link) || (minSize[kind] !== undefined && diameter >= minSize[kind]!))
  .map(({ r, kind, diameter }) => {
    let lon = Number(r.center_lon)
    if (lon > 180) lon -= 360
    return {
      id: 'iau-' + r.clean_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      name: r.name, kind, ...(regional(r.link) ? { regional: true } : {}), lon: Math.round(lon * 1000) / 1000, lat: Math.round(Number(r.center_lat) * 1000) / 1000,
      diameterKm: Math.round(diameter), origin: r.origin, approved: r.approvaldt.slice(0, 4), link: r.link,
    }
  })
  .sort((a, b) => b.diameterKm - a.diameterKm)
writeFileSync('src/content/iau-features.json', JSON.stringify({
  source: 'iau-gazetteer', note: 'Derived from the Gazetteer of Planetary Nomenclature (USGS Astrogeology / IAU WGPSN), public domain.',
  features,
}, null, 1) + '\n')
console.log(`IAU: ${features.length} of ${records.length} features`)
