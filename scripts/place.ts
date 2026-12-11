// Places the novels' places on Mars (illustrative): bun scripts/place.ts
// 1. In the Barsoomian frame (latitude; karads east of the meridian of Horz), finds the positions that break the
//    distances and bearings of content/placement.json least (weighted least squares over the sphere, many starts),
//    with stated positions held fixed. What is left over is written out per constraint, so a reader sees where the
//    novels disagree with one another.
// 2. Fits the one number that ties that frame to the real planet, the IAU longitude of the meridian of Horz, to the
//    terrain the novels describe (a mountain city high, marshes and a sunken land low) on the MOLA grid.
// Output: content/placed.json. Deterministic (seeded).
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

type P = { lat: number; lon: number }
interface Constraint { a: string; latMin?: number; latMax?: number; b?: string; deg?: number; bearing?: number; lonDiff?: number; lonHorz?: number; equalTo?: [string, string]; sd: number; ref: string; weak?: boolean; kind?: string }
const spec = JSON.parse(readFileSync('content/placement.json', 'utf8')) as {
  fixed: Record<string, { lat: number; lonHorz: number; basis: string; ref: string; why?: string; aux?: boolean }>
  priors: Record<string, { lat: number; sigma: number; why?: string }>
  constraints: Constraint[]
  terrain: { place: string; want: 'high' | 'low'; ref: string; why: string }[]
}

const R = Math.PI / 180
const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180
function arc(p: P, q: P) {
  const s = Math.sin((q.lat - p.lat) * R / 2) ** 2 + Math.cos(p.lat * R) * Math.cos(q.lat * R) * Math.sin((q.lon - p.lon) * R / 2) ** 2
  return 2 * Math.asin(Math.min(1, Math.sqrt(s))) / R
}
function bearing(p: P, q: P) {
  const y = Math.sin((q.lon - p.lon) * R) * Math.cos(q.lat * R)
  const x = Math.cos(p.lat * R) * Math.sin(q.lat * R) - Math.sin(p.lat * R) * Math.cos(q.lat * R) * Math.cos((q.lon - p.lon) * R)
  return (Math.atan2(y, x) / R + 360) % 360
}
const angle = (a: number, b: number) => Math.abs(wrap(a - b))

const names = new Set<string>()
for (const c of spec.constraints) { names.add(c.a); if (c.b) names.add(c.b) }
for (const k of Object.keys(spec.priors)) names.add(k)
const free = [...names].filter(n => !spec.fixed[n]).sort()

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
    } else { value = wrap(b!.lon - a.lon + 360) ; value = (value + 360) % 360; target = c.lonDiff!; miss = angle(value, target) }
    return { c, value, target, miss, z: miss / c.sd }
  })
}
function cost(pos: Record<string, P>) {
  let s = 0
  for (const r of residuals(pos)) s += (r.c.weak ? 0.5 : 1) * Math.min(r.z * r.z, 16 + Math.abs(r.z)) // robust beyond 4 sd
  for (const [k, p] of Object.entries(spec.priors)) s += ((pos[k]!.lat - p.lat) / p.sigma) ** 2
  return s
}

for (const [k, p] of Object.entries(spec.priors)) void k, void p
let seed = 20261211
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const fixedPos: Record<string, P> = Object.fromEntries(Object.entries(spec.fixed).map(([k, f]) => [k, { lat: f.lat, lon: f.lonHorz }]))

function solve(): Record<string, P> {
  let best: Record<string, P> | null = null, bestCost = Infinity
  for (let start = 0; start < 40; start++) {
    const pos: Record<string, P> = { ...fixedPos }
    for (const n of free) pos[n] = { lat: Math.asin(rand() * 2 - 1) / R, lon: rand() * 360 - 180 }
    let step = 20, c = cost(pos)
    while (step > 0.01) {
      let improved = false
      for (const n of free) for (const [dl, dn] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7]] as const) {
        const p = pos[n]!
        const next = { lat: Math.max(-90, Math.min(90, p.lat + dl * step)), lon: wrap(p.lon + dn * step / Math.max(Math.cos(p.lat * R), 0.2)) }
        pos[n] = next
        const nc = cost(pos)
        if (nc < c - 1e-9) { c = nc; improved = true } else pos[n] = p
      }
      if (!improved) step /= 2
    }
    if (c < bestCost) { bestCost = c; best = Object.fromEntries(Object.entries(pos).map(([k, v]) => [k, { ...v }])) }
  }
  console.log(`placement: ${free.length} free places, cost ${bestCost.toFixed(2)}`)
  return best!
}

const pos = solve()
const res = residuals(pos)

// --- the meridian of Horz on the real planet ---------------------------------------------------------------------
const W = 721, H = 361, STEP = 20
const d = new Int16Array(gunzipSync(readFileSync('src/map/data/mola-0p5.bin')).buffer.slice(0))
const z = new Float32Array(W * H)
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; z[k] = (i ? z[k - 1]! : 0) + d[k]! * STEP }
const elev = (lat: number, lon: number) => z[Math.round((90 - lat) * 2) * W + Math.round((wrap(lon) + 180) * 2)]!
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
    iau: [round(wrap(p.lon + horz)), round(p.lat)],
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
