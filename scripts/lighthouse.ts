// Mobile Lighthouse (default mobile preset: Moto G-class CPU slowdown, slow 4G) against the production build served
// as Vercel serves it: bun run build && bun scripts/lighthouse.ts [path ...]. One browser at a time.
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { serveDist } from './lib/serve'

const paths = process.argv.slice(2).length ? process.argv.slice(2) : ['/', '/entries/helium']
const server = serveDist()
mkdirSync('.local/lighthouse', { recursive: true })
try {
  for (const path of paths) {
    const out = `.local/lighthouse/${path === '/' ? 'home' : path.replace(/\W+/g, '_')}.json`
    rmSync(out, { force: true })
    const run = Bun.spawn([process.execPath, 'x', 'lighthouse@12.8.2', `http://localhost:${server.port}${path}`, '--output=json', `--output-path=${out}`,
      '--only-categories=performance', `--chrome-path=${process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'}`, '--chrome-flags=--headless=new'], { stdout: 'ignore', stderr: 'pipe', env: { ...process.env, PATH: `${process.env.PATH};C:\\Windows\\System32` } })
    // Asynchronous: the server runs in this process and must answer while Lighthouse loads the page.
    const code = await run.exited
    if (code !== 0 && !existsSync(out)) throw Error(`lighthouse failed on ${path}: ${(await new Response(run.stderr).text()).slice(-800)}`)
    const r = JSON.parse(readFileSync(out, 'utf8'))
    const a = r.audits
    console.log(`${path}: score ${Math.round(r.categories.performance.score * 100)}, FCP ${a['first-contentful-paint'].displayValue}, LCP ${a['largest-contentful-paint'].displayValue}, TBT ${a['total-blocking-time'].displayValue}, CLS ${a['cumulative-layout-shift'].displayValue}, transfer ${Math.round(a['total-byte-weight'].numericValue / 1024)} KB`)
  }
} finally { server.stop(true) }
