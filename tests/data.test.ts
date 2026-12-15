// Data checks: the MOLA display copy decodes to known heights, stated places sit where the novels put them, the
// realms round-trip through orbcraft.records/v1, the delivered index keeps science and the novels apart, and the
// numbers the About page states match the data.
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { decodeRecordLayers } from '@dajiaohuang/orbcraft/content'
import { sampleElevation } from '@dajiaohuang/orbcraft/terrain'
import { auditRegionCoverage } from '@dajiaohuang/orbcraft/overlays'
import { decodeRelief } from '../src/map/relief-decode'
import type { AtlasIndex, EntryFile } from '../src/content/types'

const relief = decodeRelief(new Uint8Array(gunzipSync(readFileSync('src/map/data/mola-0p5.bin'))))
const placed = JSON.parse(readFileSync('content/placed.json', 'utf8'))
const placement = JSON.parse(readFileSync('content/placement.json', 'utf8'))
const index = JSON.parse(readFileSync('src/generated/atlas-index.json', 'utf8')) as AtlasIndex

describe('MOLA display copy', () => {
  test('covers the planet in the published range', () => {
    let min = Infinity, max = -Infinity
    for (const v of relief.grid.values as Float32Array) { min = Math.min(min, v); max = Math.max(max, v) }
    expect(min).toBeGreaterThan(-8200); expect(min).toBeLessThan(-7000)
    expect(max).toBeGreaterThan(20000); expect(max).toBeLessThan(21300)
  })
  test('Olympus Mons is high and Hellas deep (IAU centres)', () => {
    expect(sampleElevation(relief.grid, -133.8, 18.65)!).toBeGreaterThan(18000)
    expect(sampleElevation(relief.grid, 70.5, -42.4)!).toBeLessThan(-6000)
  })
})

describe('placement', () => {
  test('stated positions are kept exactly', () => {
    for (const [id, f] of Object.entries<{ lat: number; lonHorz: number; aux?: boolean }>(placement.fixed)) {
      if (f.aux) continue
      expect(placed.places[id].barsoom).toEqual({ lat: f.lat, lonHorz: f.lonHorz })
    }
  })
  test('IAU positions are the Barsoomian ones moved by the meridian of Horz', () => {
    for (const p of Object.values<{ barsoom: { lat: number; lonHorz: number }; iau: [number, number] }>(placed.places)) {
      const lon = ((p.barsoom.lonHorz + placed.horzLon + 540) % 360) - 180
      expect(Math.abs(((p.iau[0] - lon + 540) % 360) - 180)).toBeLessThan(0.011)
      expect(p.iau[1]).toBeCloseTo(p.barsoom.lat, 2)
    }
  })
  test('every constraint cites a book and line', () => {
    for (const c of placement.constraints) expect(c.ref).toMatch(/^pg\d+:\d+$/)
  })
  test('the About page states the meridian and the number of statements', () => {
    const about = readFileSync('src/pages/AboutPage.tsx', 'utf8')
    expect(about.includes(`${String(placed.horzLon).replace('-', '−')}°`)).toBe(true)
    expect(about).toContain(`${placement.constraints.length} statements`)
    expect(about).toContain(`共 ${placement.constraints.length} 条`)
  })
})

describe('realms (orbcraft.records/v1)', () => {
  const layer = decodeRecordLayers(gunzipSync(readFileSync('src/generated/regions.bin')))[0]!
  test('each realm, as the map paints it on a globe, is a small part of the planet, not its complement', () => {
    // Polar caps and rings across ±180° are cut there by the build (splitLayerAtAntimeridian); unsplit, the painter
    // read Okar, the Valley Dor and the Toonolian Marshes as everything else. The library's audit (orbcraft 0.26
    // auditRegionCoverage) reports a region over 5% of the sphere, one that d3 would paint as its complement, a ring
    // across ±180° and a ring round a pole; none of the realms is meant to be large.
    // The polar caps (Okar, the Valley Dor) are meant to wind a pole; for them that finding is expected and no other.
    const caps = new Set<string>(JSON.parse(readFileSync('content/realms.json', 'utf8')).realms.filter((r: { capAbove?: number; capBelow?: number }) => r.capAbove !== undefined || r.capBelow !== undefined).map((r: { id: string }) => `realm-${r.id}`))
    const audit = auditRegionCoverage(layer, { limit: 0.05 })
    expect(audit.issues.filter(issue => !(issue.kind === 'pole' && caps.has(issue.id))).map(issue => issue.message)).toEqual([])
    expect(audit.issues.filter(issue => issue.kind === 'pole').map(issue => issue.id).sort()).toEqual([...caps].sort())
    expect(audit.regions).toHaveLength(layer.regions.length)
  })
  test('decode to the realms of content/realms.json, marked illustrative', () => {
    const realms = JSON.parse(readFileSync('content/realms.json', 'utf8')).realms
    expect(layer.regions.map(r => r.ref).sort()).toEqual(realms.map((r: { id: string }) => r.id).sort())
    expect(layer.refinement?.nature).toBe('illustrative')
  })
  test('Gathol keeps the stated box: equator to 10°N, 10–20 karads west of Horz', () => {
    const gathol = layer.regions.find(r => r.ref === 'gathol')!
    const ring = (gathol.geometry as GeoJSON.Polygon).coordinates[0]!
    const lats = ring.map(p => p[1]!), lons = ring.map(p => ((p[0]! - placed.horzLon + 540) % 360) - 180)
    expect(Math.min(...lats)).toBeCloseTo(0, 2); expect(Math.max(...lats)).toBeCloseTo(10, 2)
    expect(Math.min(...lons)).toBeCloseTo(-20, 2); expect(Math.max(...lons)).toBeCloseTo(-10, 2)
  })
})

describe('delivered index', () => {
  test('every entry has both languages', () => {
    for (const e of index.entries) { expect(e.name.zh, e.id).toBeTruthy(); expect(e.summary.zh, e.id).toBeTruthy() }
  })
  test('science and the novels are apart: IAU features carry no basis, placed places always do', () => {
    for (const e of index.entries) {
      if (e.layer === 'science') { expect(e.basis).toBeUndefined(); expect(e.type).toBe('feature') }
      if (e.layer === 'authored') expect(['stated', 'derived', 'assumed']).toContain(e.basis!)
      if (e.point) { expect(Math.abs(e.point[0])).toBeLessThanOrEqual(180); expect(Math.abs(e.point[1])).toBeLessThanOrEqual(90) }
    }
  })
  test('Burroughs crater is there, as science', () => {
    const crater = index.entries.find(e => e.id === 'iau-burroughs')!
    expect(crater.layer).toBe('science')
    expect(crater.point![1]).toBeCloseTo(-72.3, 1)
  })
})

test('vercel.json is the one site.config.mjs generates (orbcraft-site vercel)', () => {
  const site = require.resolve('@dajiaohuang/orbcraft/package.json').replace(/package\.json$/, 'scripts/site.mjs')
  const run = Bun.spawnSync([process.execPath, site, 'vercel', '--check'], { stdout: 'pipe', stderr: 'pipe' })
  expect(run.stderr.toString()).toBe('')
  expect(run.exitCode).toBe(0)
})

test('every index entry has its own page file, written in both languages', () => {
  for (const meta of index.entries) {
    const file = JSON.parse(readFileSync(`public/data/entries/${meta.id}.json`, 'utf8')) as EntryFile
    expect(file.meta).toEqual(meta)
    expect(file.entry.id).toBe(meta.id)
    expect(file.entry.body.en && file.entry.body.zh).toBeTruthy()
    for (const r of file.entry.related) if (index.entries.some(e => e.id === r)) expect(file.names[r]).toBeDefined()
  }
})
