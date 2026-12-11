// Phone measurement of the production build as Vercel serves it: bun run build:vercel && bun scripts/perf.ts [runs]
// [path ...]. Orbcraft's site kit serves dist/ by this site's vercel.json (Brotli copies, cache headers, fallback) and
// ./perf measures each page under the mobile preset (Moto G-class CPU slowdown, slow 4G) in the installed Chrome:
// medians of FCP, LCP, the map's `map-drawn` mark, TBT and transfer. One browser at a time.
import { readFileSync } from 'node:fs'
import { serveVercel } from '@dajiaohuang/orbcraft/site'
import { measurePages } from '@dajiaohuang/orbcraft/perf'

const [runs = '5', ...paths] = process.argv.slice(2)
const site = await serveVercel({ dir: 'dist', config: JSON.parse(readFileSync('vercel.json', 'utf8')) })
try {
  const rows = await measurePages({ origin: site.origin, pages: paths.length ? paths : ['/', '/entries/helium', '/search'], runs: Number(runs) })
  for (const r of rows) console.log(`${r.page}: FCP ${r.fcp} ms, LCP ${r.lcp} ms, map-drawn ${r.mark ?? '–'} ms (${r.marked}/${r.runs}), TBT ${r.tbt} ms, ${r.kb} KB (scripts ${r.scriptKb} KB), ${r.requests} requests`)
} finally { await site.close() }
