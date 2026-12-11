// Writes vercel.json (or with --check, fails when it differs): Orbcraft's Brotli routes for /assets, then the page
// routes and cache headers. Hashed files under /assets are immutable; files without a hash (index.html, /data/*)
// are revalidated on every request.
import { readFileSync, writeFileSync } from 'node:fs'
import { vercelBrotliRoutes } from '@dajiaohuang/orbcraft/bundler'

export const PRECOMPRESSED = ['js', 'css', 'json'] as const
const brotli = vercelBrotliRoutes({ path: '/assets', extensions: PRECOMPRESSED })
const noCache = [{ key: 'Cache-Control', value: 'no-cache' }]
const config = {
  $schema: 'https://openapi.vercel.sh/vercel.json',
  framework: 'vite',
  installCommand: 'bun install --frozen-lockfile',
  buildCommand: 'bun run build:vercel',
  outputDirectory: 'dist',
  rewrites: [
    ...brotli.rewrites,
    ...['/entries', '/entries/:id', '/search', '/about'].map(source => ({ source, destination: '/index.html' })),
  ],
  headers: [
    ...brotli.headers,
    { source: '/', headers: noCache },
    { source: '/index.html', headers: noCache },
    { source: '/(entries|search|about)(.*)', headers: noCache },
    { source: '/data/(.*)', headers: noCache },
  ],
}
const text = JSON.stringify(config, null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (readFileSync('vercel.json', 'utf8') !== text) { console.error('vercel.json is stale: bun scripts/vercel-config.ts'); process.exit(1) }
} else writeFileSync('vercel.json', text)
