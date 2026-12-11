// A static server for dist/ with the SPA fallback and the Brotli serving vercel.json gives (local checks only):
// scripts, stylesheets and JSON at quality 11 to clients that accept it, hashed assets cached as immutable.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const encoded = new Map<string, Buffer>()
const TYPES: Record<string, string> = { js: 'text/javascript', css: 'text/css', json: 'application/json', html: 'text/html; charset=utf-8', bin: 'application/octet-stream', png: 'image/png' }

export function serveDist(root = 'dist', port = 0) {
  return Bun.serve({
    port,
    fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname)
      let file = join(root, normalize(path).replace(/^([/\\])+/, ''))
      if (!(file.startsWith(normalize(root)) && existsSync(file) && statSync(file).isFile())) file = join(root, 'index.html')
      const ext = file.split('.').pop()!
      const headers: Record<string, string> = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': /[\\/]assets[\\/]/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache' }
      if (/^(js|css|json|html)$/.test(ext) && /\bbr\b/.test(request.headers.get('accept-encoding') ?? '')) {
        let body = encoded.get(file)
        if (!body) encoded.set(file, body = brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }))
        return new Response(new Uint8Array(body), { headers: { ...headers, 'content-encoding': 'br', vary: 'Accept-Encoding' } })
      }
      return new Response(Bun.file(file), { headers })
    },
  })
}

if (import.meta.main) {
  const server = serveDist(process.argv[2] ?? 'dist', Number(process.argv[3] ?? 4173))
  console.log(`serving on http://localhost:${server.port}`)
}
