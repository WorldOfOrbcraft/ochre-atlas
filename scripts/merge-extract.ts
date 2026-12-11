// Merges the per-book extractions (.local/extract/pg*.checked.json: every quote matched to its line of the Project
// Gutenberg text) into content/entities.json, the reviewed list of what the atlas describes and on what evidence.
//   bun scripts/merge-extract.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const ALIAS: Record<string, string> = {
  korus: 'lost-sea-of-korus', 'lost-sea-korus': 'lost-sea-of-korus', iss: 'river-iss', fliers: 'flier', 'air-craft': 'flier',
  'red-martians': 'red-men', 'green-men-of-mars': 'green-men', 'destination-control-compass': 'destination-compass',
  throxus: 'throxeus', 'martian-canals': 'canals', 'canals-of-mars': 'canals', therns: 'holy-therns', 'otz-mountains': 'mountains-of-otz',
  'ochre-sea-bottoms': 'dead-sea-bottoms', 'hadron-of-hastor': 'tan-hadron', 'black-men-south-pole': 'first-born',
  'yellow-men-north-pole': 'yellow-men', pole: 'south-pole', safad: 'sofad', 'martian-moons': 'moons', radium: 'radium-lamps',
  'radium-hand-light': 'radium-lamps', 'warhoons-of-the-south': 'warhoon',
}
const DROP = new Set(['tardos-mors-audience', 'circumference-of-mars', 'tenth-cycle', 'battleship', 'chariots'])
const KIND: Record<string, string> = { building: 'place', city: 'city', nation: 'nation', region: 'region', sea: 'water', river: 'water', mountain: 'region', valley: 'region', pole: 'region' }
const BOOK_ORDER = ['pg62', 'pg64', 'pg68', 'pg72', 'pg1153', 'pg69703', 'pg70691']

type Fact = { text: string; book: string; line: number; quote: string }
const merged = new Map<string, { id: string; kinds: Set<string>; names: Set<string>; books: Set<string>; facts: Fact[] }>()
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const texts = new Map<string, string[]>()
function quoteAt(book: string, line: number, quote: string) {
  if (!texts.has(book)) texts.set(book, readFileSync(`.local/sources/texts/${book}.txt`, 'utf8').split('\n'))
  const lines = texts.get(book)!
  return norm(lines.slice(Math.max(0, line - 3), line + 3).join(' ')).includes(norm(quote))
}
const manual = JSON.parse(readFileSync('content/manual-extract.json', 'utf8')) as { items: { book: string; facts: { line: number; quote: string; _ok?: boolean }[] }[] }
for (const item of manual.items) for (const f of item.facts) { f._ok = quoteAt(item.book, f.line, f.quote); if (!f._ok) throw Error(`manual: quote not at ${item.book}:${f.line}`) }
const sets = [
  ...readdirSync('.local/extract').filter(f => f.endsWith('.checked.json')).map(file => JSON.parse(readFileSync(`.local/extract/${file}`, 'utf8'))),
  ...manual.items.map(item => ({ book: item.book, items: [item] })),
]
for (const data of sets) {
  for (const item of data.items) {
    const id = ALIAS[item.id] ?? item.id
    if (DROP.has(id)) continue
    const entry = merged.get(id) ?? { id, kinds: new Set(), names: new Set(), books: new Set(), facts: [] }
    entry.kinds.add(item.kind); entry.names.add(item.name); entry.books.add(data.book)
    for (const f of item.facts ?? []) if (f._ok) entry.facts.push({ text: f.text, book: data.book, line: f.line, quote: f.quote })
    for (const r of [...(item.location?.relative ?? []), ...(item.location?.description ?? [])]) {
      if (r._ok && !entry.facts.some(f => f.book === data.book && f.line === r.line)) entry.facts.push({ text: r.text ?? `${r.direction} of ${r.to}${r.haads ? `, ${r.haads} haads` : ''}`, book: data.book, line: r.line, quote: r.quote })
    }
    merged.set(id, entry)
  }
}
function type(kinds: Set<string>): string {
  const k = [...kinds]
  for (const pick of ['nation', 'city', 'people', 'person', 'creature', 'plant', 'technology', 'unit']) if (k.includes(pick)) return pick === 'nation' && k.includes('city') ? 'city' : pick
  return KIND[k[0]!] ?? k[0]!
}
const entities = [...merged.values()].map(e => ({
  id: e.id, type: type(e.kinds), name: [...e.names].sort((a, b) => a.length - b.length)[0]!, names: [...e.names],
  books: BOOK_ORDER.filter(b => e.books.has(b)),
  facts: e.facts.sort((a, b) => BOOK_ORDER.indexOf(a.book) - BOOK_ORDER.indexOf(b.book) || a.line - b.line),
})).sort((a, b) => a.id.localeCompare(b.id))
writeFileSync('content/entities.json', JSON.stringify(entities, null, 1) + '\n')
const byType: Record<string, number> = {}
for (const e of entities) byType[e.type] = (byType[e.type] ?? 0) + 1
console.log(`${entities.length} entities, ${entities.reduce((n, e) => n + e.facts.length, 0)} facts`, byType)
