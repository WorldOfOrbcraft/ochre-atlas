// Places the novels' places on Mars (illustrative): bun scripts/place.ts
// 1. In the Barsoomian frame (latitude; karads east of the meridian of Horz), finds the positions that break the
//    distances and bearings of content/placement.json least (orbcraft's `locateOnSphere`: weighted least squares on the sphere, Huber beyond 4 sd, from the published positions),
//    with stated positions held fixed. What is left over is written out per constraint, so a reader sees where the
//    novels disagree with one another.
// 2. Fits the one number that ties that frame to the real planet, the IAU longitude of the meridian of Horz, to the
//    terrain the novels describe (a mountain city high, marshes and a sunken land low) on the MOLA grid.
// Output: content/placed.json. Deterministic (seeded).
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { DEG, RAD, centralAngle, initialBearing, wrapLongitude } from '@dajiaohuang/orbcraft'
import { locateOnSphere, type LocateConstraint } from '@dajiaohuang/orbcraft/geodesy/locate'

type P = { lat: number; lon: number }
interface Constraint { a: string; latMin?: number; latMax?: number; b?: string; deg?: number; bearing?: number; lonDiff?: number; lonHorz?: number; equalTo?: [string, string]; sd: number; ref: string; weak?: boolean; kind?: string }
const spec = JSON.parse(readFileSync('content/placement.json', 'utf8')) as {
  fixed: Record<string, { lat: number; lonHorz: number; basis: string; ref: string; why?: string; aux?: boolean }>
  priors: Record<string, { lat: number; sigma: number; why?: string }>
  start: Record<string, [number, number]>
  constraints: Constraint[]
  terrain: { place: string; want: 'high' | 'low'; ref: string; why: string }[]
}

const arc = (p: P, q: P) => centralAngle([p.lon, p.lat], [q.lon, q.lat]) * DEG
const bearing = (p: P, q: P) => initialBearing([p.lon, p.lat], [q.lon, q.lat])
const angle = (a: number, b: number) => Math.abs(wrapLongitude(a - b))


function residuals(pos: Record<string, P>) {
  return spec.constraints.map(c => {
    const a = pos[c.a]!, b = c.b ? pos[c.b]! : undefined
    let value: number, target: number, miss: number
    if (c.latMin !== undefined) { value = a.lat; target = Math.max(c.latMin, Math.min(c.latMax!, a.lat)); miss = Math.abs(value - target) }
    else if (c.lonHorz !== undefined) { value = a.lon; target = c.lonHorz; miss = angle(value, target) }
    else if (c.equalTo) { value = arc(a, b!); target = arc(pos[c.equalTo[0]]!, pos[c.equalTo[1]]!); miss = Math.abs(value - target) }
    else if (c.deg !== undefined) { value = arc(a, b!); target = c.deg; miss = Math.abs(value - target) }
    else if (c.bearing !== undefined) {
      // A bearing means little when the two places nearly coincide or lie near a pole.
      value = bearing(a, b!); target = c.bearing; miss = arc(a, b!) < 0.5 || Math.abs(a.lat) > 88 ? 0 : angle(value, target)
    } else { value = wrapLongitude(b!.lon - a.lon + 360) ; value = (value + 360) % 360; target = c.lonDiff!; miss = angle(value, target) }
    return { c, value, target, miss, z: miss / c.sd }
  })
}
// The fit is orbcraft's `locateOnSphere` (Levenberg–Marquardt on the sphere, guided and seeded starts, Huber beyond 4 sd):
// the Barsoomian frame is a sphere of Mars' radius, so a distance in degrees of arc is that many degrees of the radius.
const RADIUS_M = 3_389_500, M_PER_DEGREE = RADIUS_M * RAD
function constraintsOf(): LocateConstraint[] {
  const out: LocateConstraint[] = spec.constraints.map(c => {
    const base = { id: c.ref, weight: c.weak ? 0.5 : 1 }
    if (c.latMin !== undefined) return { ...base, kind: 'latitude', at: c.a, min: c.latMin, max: c.latMax, sd: c.sd }
    if (c.lonHorz !== undefined) return { ...base, kind: 'longitude', at: c.a, min: c.lonHorz, max: c.lonHorz, sd: c.sd }
    if (c.equalTo) return { ...base, kind: 'same-distance', from: c.a, to: c.b!, as: c.equalTo, sd: c.sd * M_PER_DEGREE }
    if (c.deg !== undefined) return { ...base, kind: 'distance', from: c.a, to: c.b!, metres: c.deg * M_PER_DEGREE, sd: c.sd * M_PER_DEGREE }
    if (c.bearing !== undefined) return { ...base, kind: 'bearing', from: c.a, to: c.b!, degrees: c.bearing, sd: c.sd }
    return { ...base, kind: 'longitude-difference', from: c.a, to: c.b!, degrees: c.lonDiff!, sd: c.sd }
  })
  for (const [k, p] of Object.entries(spec.priors)) out.push({ kind: 'latitude', at: k, min: p.lat, max: p.lat, sd: p.sigma, id: `prior ${k}` })
  // A place that only a latitude prior touches (Kadabra) has no statement about its longitude: left alone the fit drifts
  // along that flat direction. It is held at its start by a loose position prior (500 km, 8° of arc), which says nothing
  // the novels do not: the longitude stays where this atlas put it and the place stays `assumed`.
  const stated = new Set(spec.constraints.flatMap(c => [c.a, c.b, ...(c.equalTo ?? [])]))
  for (const k of Object.keys(spec.priors)) if (!stated.has(k) && !spec.fixed[k]) out.push({ kind: 'position', at: k, position: spec.start[k]!, sd: 500_000, id: `start ${k}` })
  return out
}
const fixedPos: Record<string, P> = Object.fromEntries(Object.entries(spec.fixed).map(([k, f]) => [k, { lat: f.lat, lon: f.lonHorz }]))

function solve(): Record<string, P> {
  const fit = locateOnSphere(constraintsOf(), {
    radius: RADIUS_M, robust: 4, seed: 20261211,
    // The statements leave several positions about equally good (Kadabra at the pole may stand at any longitude): the fit
    // starts from the positions published since 2026-12-11 and keeps them, moving a place only where the fit improves it.
    initial: spec.start, starts: 0, sequentialStarts: 0, maxIterations: 2000,
    fixed: Object.fromEntries(Object.entries(spec.fixed).map(([k, f]) => [k, [f.lonHorz, f.lat] as [number, number]])),
  })
  console.log(`placement: ${fit.free.length} free places, cost ${fit.cost.toFixed(2)}, rms ${fit.rms.toFixed(2)} sd, ${fit.starts} starts${fit.converged ? '' : ', NOT converged'}`)
  return { ...fixedPos, ...Object.fromEntries(Object.entries(fit.positions).map(([k, [lon, lat]]) => [k, { lat, lon }])) }
}

const pos = solve()
const res = residuals(pos)

// --- the meridian of Horz on the real planet ---------------------------------------------------------------------
const W = 721, H = 361, STEP = 20
const d = new Int16Array(gunzipSync(readFileSync('src/map/data/mola-0p5.bin')).buffer.slice(0))
const z = new Float32Array(W * H)
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; z[k] = (i ? z[k - 1]! : 0) + d[k]! * STEP }
const elev = (lat: number, lon: number) => z[Math.round((90 - lat) * 2) * W + Math.round((wrapLongitude(lon) + 180) * 2)]!
const fits: { horz: number; score: number }[] = []
for (let h = -180; h < 180; h += 1) {
  let s = 0
  for (const t of spec.terrain) { const p = pos[t.place]!; s += (t.want === 'high' ? 1 : -1) * elev(p.lat, p.lon + h) }
  fits.push({ horz: h, score: s / spec.terrain.length })
}
fits.sort((a, b) => b.score - a.score)
const horz = fits[0]!.horz
console.log(`meridian of Horz at ${horz}°E (mean terrain score ${fits[0]!.score.toFixed(0)} m; next best ${fits.slice(1, 4).map(f => `${f.horz}° ${f.score.toFixed(0)}`).join(', ')})`)

const round = (x: number) => Math.round(x * 100) / 100
const places = Object.fromEntries(Object.entries(pos).filter(([k]) => !spec.fixed[k]?.aux).map(([k, p]) => {
  const own = res.filter(r => r.c.a === k || r.c.b === k)
  const worst = own.reduce((m, r) => Math.max(m, r.z), 0)
  const f = spec.fixed[k]
  return [k, {
    barsoom: { lat: round(p.lat), lonHorz: round(p.lon) },
    iau: [round(wrapLongitude(p.lon + horz)), round(p.lat)],
    elevationM: Math.round(elev(p.lat, p.lon + horz)),
    basis: f ? f.basis : own.length ? 'derived' : 'assumed',
    worstSd: round(worst),
    constraints: own.length,
  }]
}))
writeFileSync('content/placed.json', JSON.stringify({
  generatedBy: 'scripts/place.ts', horzLon: horz,
  terrainFit: spec.terrain.map(t => ({ ...t, elevationM: Math.round(elev(pos[t.place]!.lat, pos[t.place]!.lon + horz)) })),
  places,
  residuals: res.map(r => ({ a: r.c.a, b: r.c.b, ref: r.c.ref, target: round(r.target), value: round(r.value), miss: round(r.miss), sd: r.c.sd, z: round(r.z) })),
}, null, 1) + '\n')
for (const [k, p] of Object.entries(spec.priors)) { const zz = Math.abs(pos[k]!.lat - p.lat) / p.sigma; if (zz > 1.5) console.log(`  prior ${k} lat ${p.lat}: got ${pos[k]!.lat.toFixed(1)} (${zz.toFixed(1)} sd)`) }
for (const r of res.filter(r => r.z > 2)) console.log(`  ${r.c.a}→${r.c.b ?? ''} ${r.c.ref}: wanted ${r.target.toFixed(1)}, got ${r.value.toFixed(1)} (${r.z.toFixed(1)} sd)`)
for (const [k, p] of Object.entries(places)) console.log(`  ${k.padEnd(14)} ${String(p.barsoom.lat).padStart(7)} ${String(p.barsoom.lonHorz).padStart(8)}  IAU ${p.iau.join(', ')}  ${p.elevationM} m  ${p.basis}`)
