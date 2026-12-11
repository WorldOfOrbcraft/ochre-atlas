// First-screen budget (bun run build first): the scripts the home page (the map) needs before it can draw — the entry,
// its static imports, the map page chunk and its static imports — at Brotli 11 must stay within 160 KB. Also lists
// the data the map fetches after its first paint and the whole build. Exits 1 over budget.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const BUDGET = 160 * 1024
const dist = process.argv[2] ?? 'dist'
type Chunk = { file: string; imports?: string[]; dynamicImports?: string[]; isEntry?: boolean; css?: string[]; src?: string }
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8')) as Record<string, Chunk>
const files = new Set<string>()
const visit = (key: string) => {
  const chunk = manifest[key]!
  if (files.has(chunk.file)) return
  files.add(chunk.file); chunk.css?.forEach(c => files.add(c)); chunk.imports?.forEach(visit)
}
visit('index.html')
const map = Object.keys(manifest).find(k => k === 'src/map/MapPage.tsx' || /(^|\/|_)MapPage-/.test(k))
if (!map) throw Error('no map page chunk')
visit(map)
const br = (path: string) => brotliCompressSync(readFileSync(path), { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length
// After a precompress run the text files live in assets-identity/.
const find = (file: string) => { for (const dir of ['', '../assets-identity/']) { try { const p = join(dist, file.replace('assets/', 'assets/' + dir).replace('assets/../', '')); statSync(p); return p } catch { /* next */ } } throw Error(`missing ${file}`) }
let js = 0, css = 0
for (const file of files) { const size = br(find(file)); if (file.endsWith('.css')) css += size; else js += size; console.log(`  ${file.padEnd(44)} ${(size / 1024).toFixed(1)} KB br`) }
console.log(`first screen: JS ${(js / 1024).toFixed(1)} KB + CSS ${(css / 1024).toFixed(1)} KB (Brotli 11); budget for JS ${BUDGET / 1024} KB`)
const all = readdirSync(dist, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
const total = all.reduce((n, e) => n + statSync(join(e.parentPath, e.name)).size, 0)
console.log(`build: ${all.length} files, ${(total / 1024).toFixed(0)} KB`)
if (js > BUDGET) { console.error('over the first-screen budget'); process.exit(1) }
