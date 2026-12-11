// Content checks (part of bun run check): every entity is written in both languages, facts and their translations
// line up, no body copies the novels (8 or more words in a row from a quote), the fixed Chinese renderings are used,
// and the delivered files are those the sources build (scripts/build-content.ts --check).
import { readFileSync, readdirSync } from 'node:fs'

type L = { en: string; zh?: string }
const entities = JSON.parse(readFileSync('content/entities.json', 'utf8')) as { id: string; name: string; facts: { quote: string }[] }[]
const written = new Map<string, { id: string; name: L; summary: L; body: L; facts_zh?: string[] }>()
for (const f of readdirSync('content/entries').filter(f => f.endsWith('.json'))) for (const w of JSON.parse(readFileSync(`content/entries/${f}`, 'utf8'))) written.set(w.id, w)
const brief = readFileSync('content/briefs/writers.md', 'utf8')
const glossary = [...brief.matchAll(/(?:^|· )([A-Z][A-Za-z' -]+?) ([一-鿿·（）]+)/gm)].map(m => [m[1]!.trim(), m[2]!.replace(/（.*$/, '')] as const)

const errors: string[] = [], warnings: string[] = []
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean)
for (const e of entities) {
  const w = written.get(e.id)
  if (!w) { errors.push(`${e.id}: not written`); continue }
  for (const k of ['name', 'summary', 'body'] as const) if (!w[k]?.en || !w[k]?.zh) errors.push(`${e.id}: ${k} lacks a language`)
  if ((w.facts_zh?.length ?? 0) !== e.facts.length) errors.push(`${e.id}: ${w.facts_zh?.length ?? 0} fact translations for ${e.facts.length} facts`)
  const body = ` ${words(w.body.en + ' ' + w.summary.en).join(' ')} `
  for (const f of e.facts) {
    const q = words(f.quote)
    for (let i = 0; i + 8 <= q.length; i++) {
      if (body.includes(` ${q.slice(i, i + 8).join(' ')} `)) { errors.push(`${e.id}: body copies "${q.slice(i, i + 8).join(' ')}…"`); break }
    }
  }
  for (const [en, zh] of glossary) {
    if (new RegExp(`\\b${en}\\b`).test(w.body.en) && !(w.body.zh ?? '').includes(zh)) warnings.push(`${e.id}: zh body lacks ${zh} for ${en}`)
  }
}
for (const id of written.keys()) if (!entities.some(e => e.id === id)) errors.push(`${id}: written but not an entity`)
const build = Bun.spawnSync([process.execPath, 'scripts/build-content.ts', '--check'], { stdout: 'pipe', stderr: 'pipe' })
if (build.exitCode !== 0) errors.push(`delivered content is stale or invalid:\n${build.stderr.toString()}${build.stdout.toString()}`)
console.log(`check-content: ${entities.length} entities, ${written.size} written, ${glossary.length} fixed renderings; ${errors.length} errors, ${warnings.length} warnings`)
for (const w of warnings.slice(0, 30)) console.log(`  warn ${w}`)
for (const e of errors) console.error(`  ERROR ${e}`)
if (errors.length) process.exit(1)
