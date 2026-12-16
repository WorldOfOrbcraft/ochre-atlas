// Builds what the site delivers from the reviewed content (docs/data-provenance.md):
//   bun scripts/build-content.ts [--check]
// Inputs: content/entities.json (facts with book, line and verified quote), content/entries/*.json (bilingual text by
// the writers), content/placed.json (scripts/place.ts), content/realms.json, content/books.json,
// src/content/iau-features.json and content/iau-zh.json (scientific names).
// Outputs: src/generated/atlas-index.json, public/data/entries/<id>.json, src/generated/regions.bin (orbcraft.records/v1,
// gzip) and public/data/ochre-atlas.pack.json (the whole atlas as an orbcraft.content/v1 pack, for download).
// Every output is checked: the pack with validateContentPack and auditContentPack, the realms with the record codec's
// round trip. --check builds in memory and fails when a committed output differs.
// In the pack, how each place and realm was placed is an Orbcraft `Placement` (basis stated / derived / assumed, the
// last two this site's bases, registered below) and each citation of a novel is a `ClaimLink.locator` of the kind
// `gutenberg` (line of the Project Gutenberg plain text); the registry composes `modelProfile`, which checks both.
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import {
  CONTENT_PACK_FORMAT, auditContentPack, coreProfile, createRegistry, decodeRecordLayers, encodeRecordLayers, refineRegionLayer,
  validateContentPack, type CitationLocator, type Claim, type ContentEntity, type ContentPack, type ContentProfile, type Region,
  type RegionLayer, type SourceRecord,
} from '@dajiaohuang/orbcraft/content'
import { DEG, wrapLongitude } from '@dajiaohuang/orbcraft'
import { modelProfile } from '@dajiaohuang/orbcraft/content/model'
import { splitLayerAtAntimeridian } from '@dajiaohuang/orbcraft/content/antimeridian'
import { initialBearing, sphereDestination } from '@dajiaohuang/orbcraft/geodesy'
import { woundForSphere } from '@dajiaohuang/orbcraft/overlays'
import type { AtlasIndex, Basis, Canal, Entry, EntryFile, Fact, IndexEntry } from '../src/content/types'

const check = process.argv.includes('--check')

// This site's vocabulary on top of Orbcraft's: two placement bases and a locator for a line of a Gutenberg text.
const ochreProfile: ContentProfile = {
  id: 'ochre-atlas', label: { en: 'Ochre Atlas', zh: '赭色图集' },
  placementBases: [
    { id: 'derived', label: { en: 'Derived from the novels', zh: '由原著推得' }, nature: 'editorial', rank: 2 },
    { id: 'assumed', label: { en: 'Assumed by this site', zh: '本站假定' }, nature: 'illustrative', rank: 3 },
  ],
  locatorKinds: [{
    id: 'gutenberg', label: { en: 'Project Gutenberg plain text', zh: '古登堡计划纯文本' }, required: ['line'],
    format: (l, lang) => (lang === 'zh' ? `第 ${l.extra?.line} 行` : `line ${l.extra?.line}`),
  }],
}
// Open: the entity and relation types are the site's own (city, thoat, …); the model's fields are checked strictly.
const registry = createRegistry([coreProfile, modelProfile, ochreProfile], { open: true })
const line = (n: number | string): CitationLocator => ({ kind: 'gutenberg', extra: { line: String(n) }, checked: true })
const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T
type L = { en: string; zh?: string }

interface Entity { id: string; type: string; name: string; names: string[]; books: string[]; facts: { text: string; book: string; line: number; quote: string }[] }
interface Written { id: string; name: L; summary: L; body: L; facts_zh?: string[]; related?: string[] }
interface Placed { horzLon: number; places: Record<string, { barsoom: { lat: number; lonHorz: number }; iau: [number, number]; basis: Basis; worstSd: number; constraints: number; elevationM: number }>; residuals: { a: string; b?: string; ref: string; target: number; value: number; miss: number; sd: number; z: number }[] }
interface Realm { id: string; kind: string; basis: Basis; ref?: string; why?: string; box?: [number, number, number, number]; capAbove?: number; capBelow?: number; band?: [number, number]; halfWidth?: number; around?: string; radius?: number; corridor?: [string, string] }
interface Book { id: string; title: string; zh: string; serial: string; book: string; pg: number; status: L }

const entities = read<Entity[]>('content/entities.json')
const written = new Map<string, Written>()
for (const file of readdirSync('content/entries').filter(f => f.endsWith('.json')).sort()) {
  for (const w of read<Written[]>(`content/entries/${file}`)) written.set(w.id, w)
}
const placed = read<Placed>('content/placed.json')
const realms = read<{ realms: Realm[]; canals: { id: string; from: string; to: string; ref: string; assumed?: boolean }[] }>('content/realms.json')
const books = read<Book[]>('content/books.json')
const iau = read<{ features: { id: string; name: string; kind: string; lon: number; lat: number; diameterKm: number; regional?: boolean; origin: string; approved: string; link: string }[] }>('src/content/iau-features.json')
const iauZh = existsSync('content/iau-zh.json') ? read<Record<string, string>>('content/iau-zh.json') : {}
const H = placed.horzLon
const toIau = (lat: number, lonHorz: number): [number, number] => [Math.round(wrapLongitude(lonHorz + H) * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4]

// --- geometry of the realms (illustrative) ----------------------------------------------------------------------
// Distances in degrees of arc: on the unit sphere in degrees, a distance of `deg` is `deg` along a great circle.
const destination = (from: [number, number], bearingDeg: number, deg: number): [number, number] => {
  const [lon, lat] = sphereDestination(from, bearingDeg, deg, DEG)
  return [wrapLongitude(lon), lat]
}
const bearingOf = initialBearing
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
/** A coarse irregular outline (12 vertices, radius 0.8–1.15 ×) round a centre; refinement adds the detail. */
function blob(id: string, centre: [number, number], radius: number): [number, number][] {
  let s = hash(id)
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0) / 2 ** 32)
  const ring: [number, number][] = []
  for (let k = 0; k < 12; k++) ring.push(destination(centre, k * 30 + (rnd() - 0.5) * 10, radius * (0.8 + rnd() * 0.35)))
  return ring
}
const box = ([w, s, e, n]: [number, number, number, number]): [number, number][] => {
  const ring: [number, number][] = []
  for (let x = w; x <= e; x += 1) ring.push(toIau(s, x))
  for (let y = s; y <= n; y += 1) ring.push(toIau(y, e))
  for (let x = e; x >= w; x -= 1) ring.push(toIau(n, x))
  for (let y = n; y >= s; y -= 1) ring.push(toIau(y, w))
  return ring
}
const cap = (lat: number): [number, number][] => Array.from({ length: 73 }, (_, k) => [wrapLongitude(-180 + k * 5), lat] as [number, number])
function corridor(a: [number, number], b: [number, number], half: number): [number, number][] {
  const n = 12, left: [number, number][] = [], right: [number, number][] = []
  for (let k = 0; k <= n; k++) {
    const t = k / n
    const p: [number, number] = [a[0] + wrapLongitude(b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const along = bearingOf(k < n ? p : a, k < n ? b : b)
    const w = half * (0.6 + 0.4 * Math.sin(Math.PI * t))
    left.push(destination(p, along - 90, w)); right.push(destination(p, along + 90, w))
  }
  return [...left, ...right.reverse()]
}
const at = (id: string): [number, number] => { const p = placed.places[id]; if (!p) throw Error(`realm: no placed ${id}`); return p.iau }
const close = (ring: [number, number][]) => { const r = ring.map(([x, y]) => [x, y] as [number, number]); r.push([...r[0]!] as [number, number]); return r }

const regions: Region[] = realms.realms.map(realm => {
  let ring: [number, number][]
  if (realm.box) ring = box(realm.box)
  else if (realm.capAbove !== undefined) ring = cap(realm.capAbove)
  else if (realm.capBelow !== undefined) ring = cap(realm.capBelow).reverse()
  else if (realm.band) {
    const c = placed.places[realm.around!]!.barsoom.lonHorz, w = realm.halfWidth!
    ring = box([c - w, realm.band[0], c + w, realm.band[1]])
  } else if (realm.corridor) ring = corridor(at(realm.corridor[0]), at(realm.corridor[1]), realm.halfWidth!)
  else ring = blob(realm.id, at(realm.around!), realm.radius!)
  return {
    id: `realm-${realm.id}`, ref: realm.id, name: { en: written.get(realm.id)?.name.en ?? realm.id, zh: written.get(realm.id)?.name.zh },
    kind: 'land', geometry: { type: 'Polygon', coordinates: [close(ring)] },
    attributes: { kind: realm.kind, basis: realm.basis }, claims: [`claim-realm-${realm.id}`],
    placement: { basis: realm.basis, claims: [`claim-realm-${realm.id}`] },
  }
})
const source: RegionLayer = { id: 'realms-source', title: { en: 'Realms of the novels (outline)', zh: '小说中的国度（轮廓）' }, regions, claims: ['claim-realms'] }
// Stated and polar outlines keep their course; the rest gain seeded detail (illustrative, recorded on the layer).
const keep = new Set(realms.realms.filter(r => r.basis === 'stated' || r.capAbove !== undefined || r.capBelow !== undefined || r.band).map(r => `realm-${r.id}`))
const refined = refineRegionLayer(source, { maxSegment: 0.6, roughness: 0.24, seed: 'ochre-realms-1', lock: edge => edge.regions.every(id => keep.has(id)) })
// Cut at ±180° and closed along the pole where a ring winds round it (Okar and the Valley Dor are polar caps, the
// Toonolian Marshes cross the antimeridian): unsplit, the painters read those three as their complements and tinted
// about 99 % of the planet.
const cut = splitLayerAtAntimeridian({ ...refined.layer, id: 'realms', title: { en: 'Realms of the novels (illustrative)', zh: '小说中的国度（示意）' } })
// Wound the way d3 reads polygons on a sphere (outlines clockwise): the rings came out either way round, which the map's
// painters correct on every draw, but d3, GeoJSON exports and drawPlaneRegions under a sphere read the other way as the
// rest of the globe (orbcraft 0.26 auditRegionCoverage: `complement`, five realms before this). The shapes are unchanged.
const layer: RegionLayer = { ...cut, regions: cut.regions.map(region => region.geometry.type === 'Polygon' || region.geometry.type === 'MultiPolygon' ? { ...region, geometry: woundForSphere(region.geometry) } : region) }
const regionBytes = gzipSync(encodeRecordLayers(layer, { digits: 3 }), { level: 9 })
const roundTrip = decodeRecordLayers(encodeRecordLayers(layer, { digits: 3 }))
if (roundTrip[0]?.regions.length !== layer.regions.length) throw Error('realms: record round trip lost regions')

// --- sources and claims ------------------------------------------------------------------------------------------
const sources: SourceRecord[] = [
  ...books.map(b => ({ id: b.id, title: b.title, authors: 'Edgar Rice Burroughs', year: Number(b.serial.slice(0, 4)), url: `https://www.gutenberg.org/ebooks/${b.pg}`, publisher: 'Project Gutenberg (plain text)', license: 'Public domain in the USA', locator: 'line numbers of the Project Gutenberg plain text', accessed: '2026-12-11' })),
  { id: 'mola-megdr', title: 'MGS MOLA Mission Experiment Gridded Data Record (MEGDR), MEGT90N000CB, 4 pixels per degree', authors: 'D. E. Smith et al., MGS MOLA Team', year: 2003, url: 'https://pds-geosciences.wustl.edu/missions/mgs/megdr.html', publisher: 'NASA Planetary Data System, Geosciences Node', license: 'Public domain (NASA)', locator: 'MGS-M-MOLA-5-MEGDR-L3-V1.0', accessed: '2026-12-11' },
  { id: 'iau-gazetteer', title: 'Gazetteer of Planetary Nomenclature: Mars nomenclature centre points', authors: 'IAU WGPSN; USGS Astrogeology Science Center', year: 2026, url: 'https://planetarynames.wr.usgs.gov/', publisher: 'USGS', license: 'Public domain', accessed: '2026-12-11' },
  { id: 'iau-wgccre-2015', title: 'Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2015', authors: 'B. A. Archinal et al.', year: 2018, doi: '10.1007/s10569-017-9805-5', publisher: 'Celestial Mechanics and Dynamical Astronomy', locator: 'Mars mean radius 3389.50 km' },
  { id: 'ochre-text', title: 'Ochre Atlas entries (content/entries), written from the cited facts', authors: 'Ochre Atlas', year: 2026, license: 'CC BY 4.0' },
  { id: 'ochre-placement', title: 'Ochre Atlas placement of the novels’ places (scripts/place.ts, content/placement.json)', authors: 'Ochre Atlas', year: 2026, license: 'CC BY 4.0' },
]
const claims: Claim[] = []
const bookIds = new Set(books.map(b => b.id))
const index: IndexEntry[] = []
const delivered: Record<string, Entry> = {}
const packEntities: ContentEntity[] = []
const missing: string[] = []
const typeOf = new Map(entities.map(e => [e.id, e.type]))

for (const e of entities) {
  const w = written.get(e.id)
  if (!w) { missing.push(e.id); continue }
  if (w.facts_zh && w.facts_zh.length !== e.facts.length) throw Error(`${e.id}: facts_zh has ${w.facts_zh.length}, facts ${e.facts.length}`)
  const facts: Fact[] = e.facts.map((f, k) => {
    if (!bookIds.has(f.book)) throw Error(`${e.id}: unknown book ${f.book}`)
    const id = `claim-${e.id}-${k + 1}`
    claims.push({ id, subject: `ochre:${e.type}:${e.id}`, statement: { en: f.text, zh: w.facts_zh?.[k] }, nature: 'editorial', confidence: 'high', links: [{ sourceId: f.book, relation: 'supports', locator: line(f.line), quote: f.quote }] })
    return { text: { en: f.text, zh: w.facts_zh?.[k] }, nature: 'editorial', source: f.book, line: f.line, quote: f.quote }
  })
  const p = placed.places[e.id]
  let placement: Entry['placement']
  if (p) {
    const own = placed.residuals.filter(r => r.a === e.id || r.b === e.id)
    const worst = own.reduce((m, r) => (r.z > m.z ? r : m), { z: 0 } as { z: number; ref?: string })
    const derivation: L = p.basis === 'stated'
      ? { en: `The novels state this position in karads from the meridian of Horz; the site maps that meridian to ${H}°E.`, zh: `原著以霍尔兹经线为零点给出卡拉德坐标；本站把该经线对应到东经 ${H}°。` }
      : p.basis === 'derived'
        ? { en: `Placed by the site to fit ${p.constraints} distance or bearing statement(s) in the novels (largest misfit ${p.worstSd} standard deviations${worst.ref ? `, ${worst.ref}` : ''}); the meridian of Horz is mapped to ${H}°E.`, zh: `本站根据原著 ${p.constraints} 条距离或方位描述推算（最大偏差 ${p.worstSd} 个标准差${worst.ref ? `，${worst.ref}` : ''}）；霍尔兹经线对应东经 ${H}°。` }
        : { en: 'The novels give no usable position; the site assumed one so the place can be shown.', zh: '原著未给出可用位置；本站为便于展示而假定。' }
    placement = { barsoom: p.barsoom, iau: p.iau, basis: p.basis, derivation }
    claims.push({ id: `claim-place-${e.id}`, subject: `ochre:${e.type}:${e.id}`, statement: { en: `Shown at ${p.iau[1]}°, ${p.iau[0]}°E (${p.basis}).`, zh: `显示于纬度 ${p.iau[1]}°、东经 ${p.iau[0]}°（${p.basis}）。` }, nature: 'illustrative', confidence: p.basis === 'stated' ? 'medium' : 'low', links: [{ sourceId: 'ochre-placement', relation: 'supports' }] })
  }
  const related = (w.related ?? []).filter(id => id !== e.id && typeOf.has(id) && written.has(id))
  delivered[e.id] = { id: e.id, body: w.body, facts, placement, related }
  index.push({
    id: e.id, type: e.type, name: w.name, aliases: e.names.filter(n => n !== w.name.en), summary: w.summary,
    layer: p ? 'authored' : undefined, point: p?.iau, basis: p?.basis, books: e.books,
    rank: p ? (['city', 'nation'].includes(e.type) ? (e.books.length >= 3 || p.basis === 'stated' ? 1 : 2) : 3) : undefined,
  })
  packEntities.push({
    id: e.id, ref: `ochre:${e.type}:${e.id}`, type: e.type, name: w.name, summary: w.summary, body: w.body,
    attributes: { books: e.books.join(' ') },
    ...(p ? { places: [{ kind: 'place' as const, position: p.iau, placement: { basis: p.basis, note: placement!.derivation, claims: [`claim-place-${e.id}`] } }] } : {}),
    claims: [...facts.map((_, k) => `claim-${e.id}-${k + 1}`), ...(p ? [`claim-place-${e.id}`] : [])],
  })
}
// Placed places that have no written entry yet still need a name on the map: they wait (listed in the report).
for (const id of Object.keys(placed.places)) if (!delivered[id] && !missing.includes(id)) missing.push(id)

// Scientific entries: IAU-approved names, templated from the gazetteer (nothing written by hand but the zh name).
const KIND_ZH: Record<string, string> = { mons: '山', planitia: '平原', planum: '高原', vallis: '峡谷', terra: '高地', chasma: '深谷', patera: '火山口', vastitas: '荒原', crater: '撞击坑', tholus: '丘', fossa: '沟槽', mensa: '桌山', chaos: '混杂地形' }
for (const f of iau.features) {
  const zh = iauZh[f.id]
  const name = { en: f.name, zh: zh ? `${zh}` : undefined }
  const where = `${Math.abs(f.lat).toFixed(1)}°${f.lat >= 0 ? 'N' : 'S'}, ${Math.abs(f.lon).toFixed(1)}°${f.lon >= 0 ? 'E' : 'W'}`
  const whereZh = `${f.lat >= 0 ? '北纬' : '南纬'} ${Math.abs(f.lat).toFixed(1)}°、${f.lon >= 0 ? '东经' : '西经'} ${Math.abs(f.lon).toFixed(1)}°`
  const summary = { en: `${f.kind[0]!.toUpperCase()}${f.kind.slice(1)} on the real Mars, about ${f.diameterKm.toLocaleString('en')} km across, centred at ${where}; name approved by the IAU in ${f.approved}.`, zh: `真实火星上的${KIND_ZH[f.kind] ?? '地貌'}，跨度约 ${f.diameterKm} 千米，中心位于${whereZh}；国际天文学联合会于 ${f.approved} 年批准此名。` }
  const id = f.id
  const claimId = `claim-${id}`
  claims.push({ id: claimId, subject: `ochre:feature:${id}`, statement: summary, nature: 'scientific', confidence: 'high', links: [{ sourceId: 'iau-gazetteer', relation: 'supports', quote: f.origin }] })
  index.push({ id, type: 'feature', name, summary, layer: 'science', point: [f.lon, f.lat], books: [], rank: f.regional ? 5 : f.diameterKm > 1500 ? 2 : f.kind === 'crater' && f.diameterKm < 300 ? 4 : 3 })
  delivered[id] = {
    id, body: { en: `Name origin (IAU): ${f.origin}`, zh: `命名来源（IAU 原文）：${f.origin}` },
    facts: [{ text: summary, nature: 'scientific', source: 'iau-gazetteer' }],
    placement: undefined, related: [],
  }
  packEntities.push({ id, ref: `ochre:feature:${id}`, type: 'feature', name, summary, attributes: { longitude: f.lon, latitude: f.lat, diameterKm: f.diameterKm, iauLink: f.link }, claims: [claimId] })
}
// Books.
for (const b of books) {
  const summary = { en: `Serialised ${b.serial}; in book form ${b.book}. ${b.status.en}`, zh: `${b.serial} 年连载，${b.book} 年成书。${b.status.zh}` }
  index.push({ id: b.id, type: 'book', name: { en: b.title, zh: b.zh }, summary, books: [b.id] })
  delivered[b.id] = { id: b.id, body: summary, facts: [], related: entities.filter(e => e.books[0] === b.id && delivered[e.id]).map(e => e.id).slice(0, 40) }
  claims.push({ id: `claim-book-${b.id}`, subject: `ochre:book:${b.id}`, statement: b.status, nature: 'editorial', confidence: 'high', links: [{ sourceId: b.id, relation: 'supports' }] })
  packEntities.push({ id: `book-${b.id}`, ref: `ochre:book:${b.id}`, type: 'book', name: { en: b.title, zh: b.zh }, summary, claims: [`claim-book-${b.id}`] })
}
claims.push({ id: 'claim-realms', subject: 'ochre:body:mars', statement: { en: 'Realm outlines are the site’s illustration; only Gathol’s extent is stated in the novels.', zh: '国度轮廓为本站示意；原著只明确给出加索尔的范围。' }, nature: 'illustrative', confidence: 'low', links: [{ sourceId: 'ochre-placement', relation: 'supports' }] })
for (const r of realms.realms) claims.push({ id: `claim-realm-${r.id}`, subject: `ochre:${typeOf.get(r.id) ?? 'region'}:${r.id}`, statement: { en: `Outline of ${r.id}: ${r.basis}${r.why ? ` (${r.why})` : ''}.`, zh: `${written.get(r.id)?.name.zh ?? r.id} 的轮廓：${r.basis === 'stated' ? '原著给出' : r.basis === 'derived' ? '由原著推得' : '本站假定'}。` }, nature: 'illustrative', confidence: r.basis === 'stated' ? 'high' : 'low', links: r.ref ? [{ sourceId: r.ref.split(':')[0]!, relation: 'supports', locator: line(r.ref.split(':')[1]!) }] : [{ sourceId: 'ochre-placement', relation: 'supports' }] })

claims.push({ id: 'claim-site-links', subject: 'ochre:body:mars', statement: { en: 'Links between entries: one entry’s text mentions the other (site text written from the cited facts).', zh: '条目之间的链接：一个条目的正文提到另一个（本站依据所引事实撰写的文字）。' }, nature: 'editorial', confidence: 'medium', links: [{ sourceId: 'ochre-text', relation: 'supports' }] })
// The planet itself: radius and relief (scientific).
claims.push(
  { id: 'claim-mars-radius', subject: 'ochre:body:mars', statement: { en: 'Mean radius 3,389.50 km.', zh: '平均半径 3389.50 千米。' }, nature: 'scientific', confidence: 'high', links: [{ sourceId: 'iau-wgccre-2015', relation: 'supports' }] },
  { id: 'claim-mars-relief', subject: 'ochre:body:mars', statement: { en: 'Relief from MOLA: about −8 km in Hellas to about +21 km on Olympus Mons, relative to the areoid.', zh: 'MOLA 地形：相对于火星大地水准面，从希腊平原约 −8 千米到奥林波斯山约 +21 千米。' }, nature: 'scientific', confidence: 'high', links: [{ sourceId: 'mola-megdr', relation: 'supports' }] },
)
packEntities.push({ id: 'mars', ref: 'ochre:body:mars', type: 'body', name: { en: 'Mars', zh: '火星' }, summary: { en: 'The real planet under the atlas: IAU planetocentric coordinates, east-positive longitude, mean radius 3,389.5 km.', zh: '图集底下的真实行星：IAU 行星中心坐标，东经为正，平均半径 3389.5 千米。' }, attributes: { radiusM: 3389500 }, claims: ['claim-mars-radius', 'claim-mars-relief', 'claim-realms'] })

const canals: Canal[] = realms.canals.filter(c => placed.places[c.from] && placed.places[c.to]).map(c => {
  const a = at(c.from), b = at(c.to), n = 24
  const coords: [number, number][] = []
  for (let k = 0; k <= n; k++) coords.push([Math.round((a[0] + wrapLongitude(b[0] - a[0]) * (k / n)) * 1e3) / 1e3, Math.round((a[1] + (b[1] - a[1]) * (k / n)) * 1e3) / 1e3])
  return { id: c.id, from: c.from, to: c.to, coords }
})

const pack: ContentPack = {
  format: CONTENT_PACK_FORMAT, id: 'ochre-atlas', version: '0.1.0', producer: 'ochre-atlas scripts/build-content.ts', generatedAt: '2026-12-11T00:00:00Z',
  license: 'Site text and placements CC BY 4.0; novels public domain in the USA; NASA/USGS/IAU data public domain',
  title: { en: 'Ochre Atlas: the Mars novels of 1912–1930', zh: '赭色图集：1912–1930 年的火星小说' },
  sources, claims, entities: packEntities, regionLayers: [layer],
  relations: Object.values(delivered).flatMap(d => d.related.filter(r => typeOf.has(r) && typeOf.has(d.id)).map(r => ({ id: `rel-${d.id}--${r}`, type: 'mentions', from: `ochre:${typeOf.get(d.id)}:${d.id}`, to: `ochre:${typeOf.get(r)}:${r}`, claims: ['claim-site-links'] }))),
}
const problems = validateContentPack(pack, { topology: false, registry })
if (problems.length) { console.error(problems.slice(0, 20)); throw Error(`content pack: ${problems.length} problems`) }
const audit = auditContentPack(pack, { registry })

const atlas: AtlasIndex = { horzLon: H, entries: index, canals }
const byId = new Map(index.map(e => [e.id, e]))
const outputs: [string, string | Uint8Array][] = [
  ['src/generated/atlas-index.json', JSON.stringify(atlas)],
  // One small file per entry page (entry, its index row and the names of its links), so an entry page paints
  // without waiting for the whole index.
  ...index.map((meta): [string, string] => {
    const entry = delivered[meta.id]!
    const names = Object.fromEntries(entry.related.filter(r => byId.has(r)).map(r => [r, byId.get(r)!.name]))
    return [`public/data/entries/${meta.id}.json`, JSON.stringify({ meta, entry, names } satisfies EntryFile)]
  }),
  ['src/generated/regions.bin', regionBytes],
  ['public/data/ochre-atlas.pack.json', JSON.stringify(pack)],
]
let stale = 0
const entryDir = 'public/data/entries'
const expected = new Set(index.map(e => `${e.id}.json`))
for (const f of existsSync(entryDir) ? readdirSync(entryDir) : []) if (!expected.has(f)) {
  if (check) { console.error(`stale: ${entryDir}/${f}`); stale++ } else rmSync(`${entryDir}/${f}`)
}
for (const [path, data] of outputs) {
  if (check) {
    const now = existsSync(path) ? readFileSync(path) : null
    if (!now || !now.equals(Buffer.from(data))) { console.error(`stale: ${path}`); stale++ }
  } else { mkdirSync(path.replace(/\/[^/]+$/, ''), { recursive: true }); writeFileSync(path, data) }
}
const counts: Record<string, number> = {}
for (const e of index) counts[e.type] = (counts[e.type] ?? 0) + 1
const zhMissing = index.filter(e => !e.name.zh || !e.summary.zh).length
console.log(`content: ${index.length} entries (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}), ${claims.length} claims, ${layer.regions.length} realms (${refined.stats.verticesBefore} → ${refined.stats.verticesAfter} vertices, ${regionBytes.length} B gzip), ${canals.length} canals`)
console.log(`audit: ${Object.entries(audit.issueCounts).map(([k, v]) => `${k} ${v}`).join(', ') || 'no issues'}; zh missing on ${zhMissing} entries; unwritten ${missing.length}${missing.length ? `: ${missing.slice(0, 12).join(', ')}` : ''}`)
if (check && stale) process.exit(1)
